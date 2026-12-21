#!/usr/bin/env node
/**
 * All of Bhojpatra's AWS infrastructure as ONE CloudFormation stack.
 *
 *   node scripts/aws/stack.mjs                    # PREVIEW: change set, nothing changes
 *   node scripts/aws/stack.mjs --apply            # create / update the base
 *   node scripts/aws/stack.mjs --service --apply  # + the website on ECS Fargate (after the first image push)
 *   node scripts/aws/stack.mjs --service --domain --apply  # + HTTPS for DOMAIN and www.DOMAIN on CloudFront
 *     (ACM certificate in us-east-1, validated through the Route 53 zone; once
 *     attached, later runs keep it without the flag)
 *   node scripts/aws/stack.mjs --service --db-private --apply   # after the data copy
 *   (--db-public opens RDS to this IP again; without either flag the current setting is kept)
 *   node scripts/aws/stack.mjs --outputs          # print the stack outputs
 *
 * Base: VPC (2 public + 2 private subnets), a t3.micro NAT instance (~$8/mo
 * instead of a ~$45/mo NAT gateway) with automatic recovery, a free S3 gateway
 * endpoint, RDS PostgreSQL 17 (db.t4g.micro, encrypted, 7-day backups,
 * deletion protection, snapshot on delete), a private versioned S3 bucket, the
 * ECR repository, IAM roles (ECS task execution, app task, GitHub Actions
 * deploy role via OIDC) and an optional monthly budget alert.
 * Service (--service): ECS Fargate (0.5 vCPU / 1 GB, 1–3 tasks on CPU, in the
 * private subnets) behind an Application Load Balancer, behind CloudFront.
 * CloudFront gives HTTPS on *.cloudfront.net at once, caches /_next/static at
 * the edge in India and adds CloudFront-Viewer-City (read by /api/geo/hint).
 * The ALB only accepts CloudFront's addresses AND a secret origin header
 * (SSM /bhojpatra/infra/ORIGIN_VERIFY), so the site cannot be reached around
 * CloudFront. Deploys roll with zero downtime; a release whose containers fail
 * the health check is rolled back automatically (ECS circuit breaker).
 * App Runner was the first choice, but AWS closed it to new accounts in 2026.
 * Secrets come from SSM Parameter Store /bhojpatra/prod/* (free tier), written
 * by params.mjs and db-user.mjs. Every parameter present at deploy time is
 * wired in.
 *
 * RDS is reachable from the internet ONLY while --db-private is not passed, and
 * then only from this machine's current IP (/32) over verified TLS — for the
 * data copy. Pass --db-private once the copy is done (migration step M2.7).
 * Settings: ~/.bhojpatra-aws/migration.json (region, domain, budgetEmail, …).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const SERVICE = args.includes("--service");
const DB_PRIVATE_FLAG = args.includes("--db-private");
const DB_PUBLIC_FLAG = args.includes("--db-public");
const conf = (() => {
  try {
    return JSON.parse(readFileSync(path.join(os.homedir(), ".bhojpatra-aws", "migration.json"), "utf8"));
  } catch {
    return {};
  }
})();
const REGION = conf.region || "ap-south-1";
const STACK = conf.stackName || "bhojpatra";
const REPO = conf.ecrRepo || "bhojpatra";
const DOMAIN = conf.domain || "bhojpatra.co.in";
const GITHUB_REPO = conf.githubRepo || "Sony17/Bhojpatra";
const PARAM_PREFIX = "/bhojpatra/prod/";

function aws(...a) {
  return execFileSync("aws", [...a, "--region", REGION, "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}
const awsJson = (...a) => JSON.parse(aws(...a) || "null");
const tryJson = (...a) => {
  try {
    return awsJson(...a);
  } catch {
    return null;
  }
};

if (args.includes("--outputs")) {
  const s = tryJson("cloudformation", "describe-stacks", "--stack-name", STACK);
  if (!s) {
    console.log(`No stack ${STACK} in ${REGION}.`);
    process.exit(1);
  }
  for (const o of s.Stacks[0].Outputs || []) console.log(`${o.OutputKey.padEnd(22)} ${o.OutputValue}`);
  process.exit(0);
}

/* ── What already exists (so the stack adopts rather than collides) ─────── */
// --print: emit the template offline (for linting), no AWS calls.
const PRINT = args.includes("--print");
const ident = PRINT ? { Account: "000000000000", Arn: "arn:aws:iam::000000000000:user/x" } : awsJson("sts", "get-caller-identity");
const ACCOUNT = ident.Account;
if (/:root$/.test(ident.Arn)) console.warn("! Signed in as the ROOT user. Works, but use an admin IAM user day to day (step M1.4).\n");
const ecrExists = PRINT ? false : Boolean(tryJson("ecr", "describe-repositories", "--repository-names", REPO));
const oidcArn = PRINT
  ? undefined
  : (tryJson("iam", "list-open-id-connect-providers")?.OpenIDConnectProviderList || []).map((p) => p.Arn).find((a) => a.endsWith("/token.actions.githubusercontent.com"));
const existingStack = PRINT ? null : tryJson("cloudformation", "describe-stacks", "--stack-name", STACK)?.Stacks?.[0];
// Resources this stack already manages must stay in the template, or an update
// would remove them (it would delete the GitHub OIDC provider it created).
const owned = new Set(existingStack ? (tryJson("cloudformation", "describe-stack-resources", "--stack-name", STACK)?.StackResources || []).map((r) => r.LogicalResourceId) : []);
const ownRepo = owned.has("Repo");
const ownOidc = owned.has("GitHubOidc");
// RDS exposure: explicit flag wins; otherwise keep what the stack has now
// (a brand-new stack starts public-to-this-IP for the data copy).
const currentDbPublic = existingStack?.Parameters?.find((p) => p.ParameterKey === "DbPublic")?.ParameterValue;
const DB_PRIVATE = DB_PRIVATE_FLAG ? true : DB_PUBLIC_FLAG ? false : currentDbPublic ? currentDbPublic === "false" : false;
const params = PRINT ? ["DATABASE_URL", "SESSION_SECRET", "RAZORPAY_KEY_ID"] : [];
let next;
while (!PRINT) {
  const page = tryJson("ssm", "get-parameters-by-path", "--path", PARAM_PREFIX, ...(next ? ["--next-token", next] : []));
  params.push(...(page?.Parameters || []).map((p) => p.Name.slice(PARAM_PREFIX.length)));
  next = page?.NextToken;
  if (!next) break;
}
// RDS needs an exact engine version: the newest PostgreSQL 17.x offered here.
const runningVersion = existingStack
  ? tryJson("rds", "describe-db-instances", "--db-instance-identifier", conf.rdsId || "bhojpatra-db")?.DBInstances?.[0]?.EngineVersion
  : undefined;
const PG_VERSION = PRINT
  ? "17.6"
  : runningVersion || (tryJson("rds", "describe-db-engine-versions", "--engine", "postgres", "--query", "DBEngineVersions[?starts_with(EngineVersion, '17.')].EngineVersion") || [])
      .sort((a, b) => Number(a.split(".")[1]) - Number(b.split(".")[1]))
      .pop() || "17.6";
const myIp = PRINT ? "203.0.113.7" : (await fetch("https://checkip.amazonaws.com").then((r) => r.text())).trim();

if (SERVICE && !params.includes("DATABASE_URL")) {
  console.error("No /bhojpatra/prod/DATABASE_URL yet: run scripts/aws/db-user.mjs --apply first.");
  process.exit(1);
}
if (SERVICE && !params.includes("SESSION_SECRET")) {
  console.error("No /bhojpatra/prod/SESSION_SECRET yet: run scripts/aws/params.mjs --apply first.");
  process.exit(1);
}

/* CloudFront → ALB shared secret. Lives in SSM outside the app's prefix, so
   it is never handed to the app; created once, on the first --service --apply. */
const ORIGIN_PARAM = "/bhojpatra/infra/ORIGIN_VERIFY";
let ORIGIN_SECRET = "preview-only";
if (SERVICE && !PRINT) {
  const got = tryJson("ssm", "get-parameter", "--name", ORIGIN_PARAM, "--with-decryption");
  if (got) ORIGIN_SECRET = got.Parameter.Value;
  else if (APPLY) {
    ORIGIN_SECRET = (await import("node:crypto")).randomBytes(24).toString("base64url");
    aws("ssm", "put-parameter", "--name", ORIGIN_PARAM, "--type", "SecureString", "--value", ORIGIN_SECRET);
  }
}

/* Custom domain: an ACM certificate in us-east-1 (CloudFront only uses that
   region) for DOMAIN + www, validated by CNAMEs in the Route 53 zone. Attached
   on --domain once ISSUED; kept on later runs while the stack serves it. */
const DOMAIN_FLAG = args.includes("--domain");
let CERT_ARN = null;
if (SERVICE && !PRINT) {
  const acm = (...a) => JSON.parse(execFileSync("aws", ["acm", ...a, "--region", "us-east-1", "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) || "null");
  const keep = (existingStack?.Outputs || []).some((o) => o.OutputKey === "CustomDomain");
  if (DOMAIN_FLAG || keep) {
    const list = acm("list-certificates", "--certificate-statuses", "ISSUED", "PENDING_VALIDATION").CertificateSummaryList || [];
    let arn = list.filter((c) => c.DomainName === DOMAIN).sort((a, b) => (a.Status === "ISSUED" ? -1 : 1) - (b.Status === "ISSUED" ? -1 : 1))[0]?.CertificateArn;
    if (!arn && APPLY) {
      arn = acm("request-certificate", "--domain-name", DOMAIN, "--subject-alternative-names", `www.${DOMAIN}`, "--validation-method", "DNS", "--idempotency-token", "bhojpatra").CertificateArn;
      console.log(`Requested certificate for ${DOMAIN} + www.${DOMAIN}`);
    }
    if (!arn) console.log(`Certificate for ${DOMAIN}: none yet (--apply requests it).`);
    else {
      let cert;
      for (let i = 0; i < 20; i++) {
        cert = acm("describe-certificate", "--certificate-arn", arn).Certificate;
        if (cert.Status === "ISSUED" || (cert.DomainValidationOptions || []).every((v) => v.ResourceRecord)) break;
        execFileSync("sleep", ["3"]);
      }
      if (cert.Status === "ISSUED") CERT_ARN = arn;
      else if (APPLY) {
        const zone = (awsJson("route53", "list-hosted-zones-by-name", "--dns-name", `${DOMAIN}.`, "--max-items", "1").HostedZones || []).find((z) => z.Name === `${DOMAIN}.`);
        if (!zone) throw new Error(`No Route 53 zone for ${DOMAIN}: run scripts/aws/dns.mjs --apply first.`);
        const recs = [...new Map((cert.DomainValidationOptions || []).map((v) => [v.ResourceRecord.Name, v.ResourceRecord])).values()];
        aws("route53", "change-resource-record-sets", "--hosted-zone-id", zone.Id, "--change-batch", JSON.stringify({ Comment: "ACM validation", Changes: recs.map((r) => ({ Action: "UPSERT", ResourceRecordSet: { Name: r.Name, Type: r.Type, TTL: 300, ResourceRecords: [{ Value: r.Value }] } })) }));
        console.log(`Validation records are in the Route 53 zone. Waiting for the certificate (needs GoDaddy's nameservers set to Route 53)…`);
        try {
          execFileSync("aws", ["acm", "wait", "certificate-validated", "--certificate-arn", arn, "--region", "us-east-1"], { stdio: "ignore", timeout: 15 * 60_000 });
          CERT_ARN = arn;
        } catch {
          console.error(`Certificate still ${acm("describe-certificate", "--certificate-arn", arn).Certificate.Status}. Check the nameservers (dig NS ${DOMAIN}), then re-run.`);
          process.exit(1);
        }
      } else console.log(`Certificate for ${DOMAIN}: ${cert.Status} (--apply adds the validation records and waits).`);
    }
  }
}

/* ── Template ────────────────────────────────────────────────────────────── */
const ref = (x) => ({ Ref: x });
const att = (x, a) => ({ "Fn::GetAtt": [x, a] });
const sub = (s) => ({ "Fn::Sub": s });
const az = (i) => ({ "Fn::Select": [i, { "Fn::GetAZs": "" }] });
const tags = (name) => [{ Key: "Name", Value: `${STACK}-${name}` }, { Key: "app", Value: "bhojpatra" }];
const BUCKET = conf.bucket || `bhojpatra-uploads-${ACCOUNT}`;
const repoArn = sub(`arn:aws:ecr:\${AWS::Region}:\${AWS::AccountId}:repository/${REPO}`);

const R = {
  Vpc: { Type: "AWS::EC2::VPC", Properties: { CidrBlock: "10.40.0.0/16", EnableDnsSupport: true, EnableDnsHostnames: true, Tags: tags("vpc") } },
  Igw: { Type: "AWS::EC2::InternetGateway", Properties: { Tags: tags("igw") } },
  IgwAttach: { Type: "AWS::EC2::VPCGatewayAttachment", Properties: { VpcId: ref("Vpc"), InternetGatewayId: ref("Igw") } },
  PublicRt: { Type: "AWS::EC2::RouteTable", Properties: { VpcId: ref("Vpc"), Tags: tags("public") } },
  PublicRoute: { Type: "AWS::EC2::Route", DependsOn: "IgwAttach", Properties: { RouteTableId: ref("PublicRt"), DestinationCidrBlock: "0.0.0.0/0", GatewayId: ref("Igw") } },
  PrivateRt: { Type: "AWS::EC2::RouteTable", Properties: { VpcId: ref("Vpc"), Tags: tags("private") } },
  PrivateRoute: { Type: "AWS::EC2::Route", Properties: { RouteTableId: ref("PrivateRt"), DestinationCidrBlock: "0.0.0.0/0", InstanceId: ref("NatHost") } },
  S3Endpoint: { Type: "AWS::EC2::VPCEndpoint", Properties: { VpcId: ref("Vpc"), ServiceName: sub("com.amazonaws.${AWS::Region}.s3"), VpcEndpointType: "Gateway", RouteTableIds: [ref("PrivateRt")] } },
  NatSg: {
    Type: "AWS::EC2::SecurityGroup",
    Properties: { GroupDescription: "NAT instance: forwards private-subnet traffic", VpcId: ref("Vpc"), SecurityGroupIngress: [{ IpProtocol: "-1", CidrIp: "10.40.0.0/16" }], Tags: tags("nat") },
  },
  // Logical id "NatHost" (was "Nat"): the first NAT instance never turned NAT on
  // (dnf was OOM-killed on 512 MB), and user data only runs on first boot, so
  // the fix needs a fresh instance. CloudFormation swaps it in, then deletes the old one.
  NatHost: {
    Type: "AWS::EC2::Instance",
    Properties: {
      InstanceType: "t3.micro", // 1 GB; t4g.nano OOM-killed dnf, and t4g.nano/micro had no capacity in Mumbai on 2026-12-08
      ImageId: ref("NatAmi"),
      SubnetId: ref("PublicA"),
      SourceDestCheck: false,
      SecurityGroupIds: [ref("NatSg")],
      Tags: tags("nat"),
      UserData: {
        "Fn::Base64": [
          "#!/bin/bash",
          "set -euxo pipefail",
          "# 512 MB is too little for dnf: add 1 GB of swap first",
          "fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile",
          "echo '/swapfile none swap defaults 0 0' >> /etc/fstab",
          "systemctl disable --now dnf-makecache.timer || true",
          "rpm -q nftables || dnf install -y --setopt=install_weak_deps=False nftables",
          "echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-nat.conf && sysctl -p /etc/sysctl.d/99-nat.conf",
          "IF=$(ip route show default | awk '{print $5}' | head -1)",
          "cat > /etc/sysconfig/nftables.conf <<EOF",
          "table ip nat {",
          "  chain postrouting { type nat hook postrouting priority 100; oifname \"$IF\" masquerade; }",
          "}",
          "EOF",
          "systemctl enable --now nftables",
          "",
        ].join("\n"),
      },
    },
  },
  NatRecover: {
    Type: "AWS::CloudWatch::Alarm",
    Properties: {
      AlarmDescription: "Recover the NAT instance if its host fails",
      Namespace: "AWS/EC2",
      MetricName: "StatusCheckFailed_System",
      Dimensions: [{ Name: "InstanceId", Value: ref("NatHost") }],
      Statistic: "Maximum",
      Period: 60,
      EvaluationPeriods: 2,
      Threshold: 1,
      ComparisonOperator: "GreaterThanOrEqualToThreshold",
      AlarmActions: [sub("arn:aws:automate:${AWS::Region}:ec2:recover")],
    },
  },
  AppSg: { Type: "AWS::EC2::SecurityGroup", Properties: { GroupDescription: "App Runner VPC connector (outbound only)", VpcId: ref("Vpc"), Tags: tags("app") } },
  DbSg: {
    Type: "AWS::EC2::SecurityGroup",
    Properties: {
      GroupDescription: "RDS: the app, plus the admin IP only while DbPublic",
      VpcId: ref("Vpc"),
      SecurityGroupIngress: [
        { IpProtocol: "tcp", FromPort: 5432, ToPort: 5432, SourceSecurityGroupId: ref("AppSg") },
        { "Fn::If": ["DbIsPublic", { IpProtocol: "tcp", FromPort: 5432, ToPort: 5432, CidrIp: ref("AdminCidr") }, ref("AWS::NoValue")] },
      ],
      Tags: tags("db"),
    },
  },
  DbSubnets: { Type: "AWS::RDS::DBSubnetGroup", Properties: { DBSubnetGroupDescription: "Bhojpatra RDS", SubnetIds: [ref("PublicA"), ref("PublicB")] } },
  Db: {
    Type: "AWS::RDS::DBInstance",
    DeletionPolicy: "Snapshot",
    UpdateReplacePolicy: "Snapshot",
    Properties: {
      DBInstanceIdentifier: conf.rdsId || "bhojpatra-db",
      Engine: "postgres",
      EngineVersion: PG_VERSION, // newest 17.x at creation, then whatever is running (minor upgrades are automatic)
      DBInstanceClass: "db.t4g.micro",
      AllocatedStorage: "20",
      MaxAllocatedStorage: 100,
      StorageType: "gp3",
      StorageEncrypted: true,
      DBName: "bhojpatra",
      MasterUsername: "bhojpatra_admin",
      ManageMasterUserPassword: true,
      BackupRetentionPeriod: 7,
      DeletionProtection: true,
      AutoMinorVersionUpgrade: true,
      CopyTagsToSnapshot: true,
      PubliclyAccessible: { "Fn::If": ["DbIsPublic", true, false] },
      DBSubnetGroupName: ref("DbSubnets"),
      VPCSecurityGroups: [ref("DbSg")],
      Tags: tags("db"),
    },
  },
  Bucket: {
    Type: "AWS::S3::Bucket",
    DeletionPolicy: "Retain",
    UpdateReplacePolicy: "Retain",
    Properties: {
      BucketName: BUCKET,
      PublicAccessBlockConfiguration: { BlockPublicAcls: true, IgnorePublicAcls: true, BlockPublicPolicy: true, RestrictPublicBuckets: true },
      OwnershipControls: { Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }] },
      BucketEncryption: { ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: "AES256" }, BucketKeyEnabled: true }] },
      VersioningConfiguration: { Status: "Enabled" },
      LifecycleConfiguration: { Rules: [{ Id: "expire-old-versions", Status: "Enabled", NoncurrentVersionExpiration: { NoncurrentDays: 30 }, AbortIncompleteMultipartUpload: { DaysAfterInitiation: 7 } }] },
      Tags: tags("uploads"),
    },
  },
  BucketTls: {
    Type: "AWS::S3::BucketPolicy",
    Properties: {
      Bucket: ref("Bucket"),
      PolicyDocument: {
        Statement: [{ Sid: "TlsOnly", Effect: "Deny", Principal: "*", Action: "s3:*", Resource: [att("Bucket", "Arn"), sub(`\${Bucket.Arn}/*`)], Condition: { Bool: { "aws:SecureTransport": "false" } } }],
      },
    },
  },
  // ECS task execution role: pulls the image, writes logs, reads the SSM secrets.
  AccessRole: {
    Type: "AWS::IAM::Role",
    Properties: {
      AssumeRolePolicyDocument: { Statement: [{ Effect: "Allow", Principal: { Service: "ecs-tasks.amazonaws.com" }, Action: "sts:AssumeRole" }] },
      ManagedPolicyArns: ["arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"],
      Policies: [
        {
          PolicyName: "bhojpatra-secrets",
          PolicyDocument: {
            Statement: [
              { Effect: "Allow", Action: ["ssm:GetParameters", "ssm:GetParameter"], Resource: sub(`arn:aws:ssm:\${AWS::Region}:\${AWS::AccountId}:parameter${PARAM_PREFIX}*`) },
              { Effect: "Allow", Action: "kms:Decrypt", Resource: "*", Condition: { StringEquals: { "kms:ViaService": sub("ssm.${AWS::Region}.amazonaws.com") } } },
            ],
          },
        },
      ],
    },
  },
  // The app's own role inside the container: the uploads bucket, nothing else.
  InstanceRole: {
    Type: "AWS::IAM::Role",
    Properties: {
      AssumeRolePolicyDocument: { Statement: [{ Effect: "Allow", Principal: { Service: "ecs-tasks.amazonaws.com" }, Action: "sts:AssumeRole" }] },
      Policies: [
        {
          PolicyName: "bhojpatra-app",
          PolicyDocument: {
            Statement: [
              { Effect: "Allow", Action: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], Resource: sub(`\${Bucket.Arn}/*`) },
              { Effect: "Allow", Action: "s3:ListBucket", Resource: att("Bucket", "Arn") },
              // ECS Exec: lets `scripts/aws/db-tunnel.mjs` open a private
              // Session Manager tunnel through a running task to RDS.
              {
                Effect: "Allow",
                Action: ["ssmmessages:CreateControlChannel", "ssmmessages:CreateDataChannel", "ssmmessages:OpenControlChannel", "ssmmessages:OpenDataChannel"],
                Resource: "*",
              },
            ],
          },
        },
      ],
    },
  },
  DeployRole: {
    Type: "AWS::IAM::Role",
    Properties: {
      Description: "GitHub Actions (main branch only) pushes images and rolls the ECS service",
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Effect: "Allow",
            Principal: { Federated: ownOidc || !oidcArn ? ref("GitHubOidc") : oidcArn },
            Action: "sts:AssumeRoleWithWebIdentity",
            Condition: {
              StringEquals: { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
              StringLike: { "token.actions.githubusercontent.com:sub": `repo:${GITHUB_REPO}:ref:refs/heads/main` },
            },
          },
        ],
      },
      Policies: [
        {
          PolicyName: "deploy",
          PolicyDocument: {
            Statement: [
              { Effect: "Allow", Action: "ecr:GetAuthorizationToken", Resource: "*" },
              {
                Effect: "Allow",
                Action: ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload", "ecr:GetDownloadUrlForLayer", "ecr:InitiateLayerUpload", "ecr:PutImage", "ecr:UploadLayerPart"],
                Resource: repoArn,
              },
              { Effect: "Allow", Action: ["ecs:UpdateService", "ecs:DescribeServices"], Resource: sub("arn:aws:ecs:${AWS::Region}:${AWS::AccountId}:service/bhojpatra/bhojpatra") },
            ],
          },
        },
      ],
    },
  },
};
for (const [name, i, cidr, isPublic] of [["PublicA", 0, "10.40.0.0/24", true], ["PublicB", 1, "10.40.1.0/24", true], ["PrivateA", 0, "10.40.10.0/24", false], ["PrivateB", 1, "10.40.11.0/24", false]]) {
  R[name] = { Type: "AWS::EC2::Subnet", Properties: { VpcId: ref("Vpc"), AvailabilityZone: az(i), CidrBlock: cidr, MapPublicIpOnLaunch: isPublic, Tags: tags(name.toLowerCase()) } };
  R[`${name}Rt`] = { Type: "AWS::EC2::SubnetRouteTableAssociation", Properties: { SubnetId: ref(name), RouteTableId: ref(isPublic ? "PublicRt" : "PrivateRt") } };
}
if (ownRepo || !ecrExists) {
  R.Repo = {
    Type: "AWS::ECR::Repository",
    DeletionPolicy: "Retain",
    UpdateReplacePolicy: "Retain",
    Properties: {
      RepositoryName: REPO,
      ImageScanningConfiguration: { ScanOnPush: true },
      LifecyclePolicy: { LifecyclePolicyText: JSON.stringify({ rules: [{ rulePriority: 1, description: "keep the last 20 images", selection: { tagStatus: "any", countType: "imageCountMoreThan", countNumber: 20 }, action: { type: "expire" } }] }) },
    },
  };
}
if (ownOidc || !oidcArn) {
  R.GitHubOidc = { Type: "AWS::IAM::OIDCProvider", Properties: { Url: "https://token.actions.githubusercontent.com", ClientIdList: ["sts.amazonaws.com"] } };
}
if (conf.budgetEmail) {
  R.Budget = {
    Type: "AWS::Budgets::Budget",
    Properties: {
      Budget: { BudgetName: "bhojpatra-monthly", BudgetType: "COST", TimeUnit: "MONTHLY", BudgetLimit: { Amount: Number(conf.budgetUsd || 80), Unit: "USD" } },
      NotificationsWithSubscribers: [50, 80, 100].map((pct) => ({
        Notification: { NotificationType: pct === 100 ? "FORECASTED" : "ACTUAL", ComparisonOperator: "GREATER_THAN", Threshold: pct, ThresholdType: "PERCENTAGE" },
        // budgetEmail may list several addresses, comma-separated.
        Subscribers: String(conf.budgetEmail).split(",").map((a) => a.trim()).filter(Boolean).map((Address) => ({ SubscriptionType: "EMAIL", Address })),
      })),
    },
  };
}

/* The website (second phase: needs an image in ECR first). */
const SECRET_NAMES = params.filter((n) => /^[A-Z][A-Z0-9_]*$/.test(n));
if (SERVICE) {
  const CDN_PREFIX_LIST = PRINT
    ? "pl-00000000"
    : tryJson("ec2", "describe-managed-prefix-lists", "--filters", "Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing")?.PrefixLists?.[0]?.PrefixListId;
  if (!CDN_PREFIX_LIST) throw new Error("CloudFront origin-facing prefix list not found in this region.");
  R.Logs = { Type: "AWS::Logs::LogGroup", Properties: { LogGroupName: "/bhojpatra/app", RetentionInDays: 30 } };
  R.Cluster = { Type: "AWS::ECS::Cluster", Properties: { ClusterName: "bhojpatra", ClusterSettings: [{ Name: "containerInsights", Value: "disabled" }], Tags: tags("cluster") } };
  R.AlbSg = {
    Type: "AWS::EC2::SecurityGroup",
    Properties: {
      GroupDescription: "Load balancer: CloudFront only",
      VpcId: ref("Vpc"),
      SecurityGroupIngress: [{ IpProtocol: "tcp", FromPort: 80, ToPort: 80, SourcePrefixListId: CDN_PREFIX_LIST }],
      Tags: tags("alb"),
    },
  };
  R.AppFromAlb = { Type: "AWS::EC2::SecurityGroupIngress", Properties: { GroupId: ref("AppSg"), IpProtocol: "tcp", FromPort: 3000, ToPort: 3000, SourceSecurityGroupId: ref("AlbSg") } };
  R.Alb = {
    Type: "AWS::ElasticLoadBalancingV2::LoadBalancer",
    Properties: {
      Name: "bhojpatra",
      Scheme: "internet-facing",
      Type: "application",
      Subnets: [ref("PublicA"), ref("PublicB")],
      SecurityGroups: [ref("AlbSg")],
      LoadBalancerAttributes: [
        { Key: "idle_timeout.timeout_seconds", Value: "60" },
        { Key: "routing.http.drop_invalid_header_fields.enabled", Value: "true" },
      ],
      Tags: tags("alb"),
    },
  };
  R.Targets = {
    Type: "AWS::ElasticLoadBalancingV2::TargetGroup",
    Properties: {
      Port: 3000,
      Protocol: "HTTP",
      TargetType: "ip",
      VpcId: ref("Vpc"),
      HealthCheckPath: "/api/health?live=1",
      Matcher: { HttpCode: "200" },
      HealthCheckIntervalSeconds: 15,
      HealthyThresholdCount: 2,
      UnhealthyThresholdCount: 3,
      TargetGroupAttributes: [{ Key: "deregistration_delay.timeout_seconds", Value: "30" }],
      Tags: tags("app"),
    },
  };
  R.Listener = {
    Type: "AWS::ElasticLoadBalancingV2::Listener",
    Properties: {
      LoadBalancerArn: ref("Alb"),
      Port: 80,
      Protocol: "HTTP",
      // Anything without CloudFront's secret header is refused.
      DefaultActions: [{ Type: "fixed-response", FixedResponseConfig: { StatusCode: "403", ContentType: "text/plain", MessageBody: "Forbidden" } }],
    },
  };
  R.FromCdn = {
    Type: "AWS::ElasticLoadBalancingV2::ListenerRule",
    Properties: {
      ListenerArn: ref("Listener"),
      Priority: 1,
      Conditions: [{ Field: "http-header", HttpHeaderConfig: { HttpHeaderName: "X-Origin-Verify", Values: [ORIGIN_SECRET] } }],
      Actions: [{ Type: "forward", TargetGroupArn: ref("Targets") }],
    },
  };
  R.Task = {
    Type: "AWS::ECS::TaskDefinition",
    Properties: {
      Family: "bhojpatra",
      Cpu: "512",
      Memory: "1024",
      NetworkMode: "awsvpc",
      RequiresCompatibilities: ["FARGATE"],
      RuntimePlatform: { CpuArchitecture: "X86_64", OperatingSystemFamily: "LINUX" },
      ExecutionRoleArn: att("AccessRole", "Arn"),
      TaskRoleArn: att("InstanceRole", "Arn"),
      ContainerDefinitions: [
        {
          Name: "app",
          // :latest is resolved to an exact digest at each deployment, so a
          // rollback always returns to the previous release's image.
          Image: sub(`\${AWS::AccountId}.dkr.ecr.\${AWS::Region}.amazonaws.com/${REPO}:latest`),
          Essential: true,
          PortMappings: [{ ContainerPort: 3000, Protocol: "tcp" }],
          Environment: [
            { Name: "HOSTING", Value: "aws" },
            { Name: "SITE_URL", Value: `https://${conf.siteHost || `www.${DOMAIN}`}` },
            { Name: "S3_BUCKET", Value: BUCKET },
            { Name: "S3_REGION", Value: REGION },
            { Name: "DB_SSL_CA_FILE", Value: "/app/certs/rds-global-bundle.pem" },
          ],
          Secrets: SECRET_NAMES.map((n) => ({ Name: n, ValueFrom: sub(`arn:aws:ssm:\${AWS::Region}:\${AWS::AccountId}:parameter${PARAM_PREFIX}${n}`) })),
          LogConfiguration: { LogDriver: "awslogs", Options: { "awslogs-group": ref("Logs"), "awslogs-region": REGION, "awslogs-stream-prefix": "app" } },
          StopTimeout: 30,
        },
      ],
      Tags: tags("app"),
    },
  };
  R.Service = {
    Type: "AWS::ECS::Service",
    DependsOn: ["FromCdn"],
    Properties: {
      ServiceName: "bhojpatra",
      Cluster: ref("Cluster"),
      TaskDefinition: ref("Task"),
      LaunchType: "FARGATE",
      PlatformVersion: "LATEST",
      DesiredCount: 1,
      HealthCheckGracePeriodSeconds: 60,
      // ECS Exec, for the private local→RDS tunnel (scripts/aws/db-tunnel.mjs).
      // Takes effect on tasks started after it is on (the next deploy).
      EnableExecuteCommand: true,
      // Zero-downtime rolling deploy; a release that fails its health check is rolled back.
      DeploymentConfiguration: { MinimumHealthyPercent: 100, MaximumPercent: 200, DeploymentCircuitBreaker: { Enable: true, Rollback: true } },
      NetworkConfiguration: { AwsvpcConfiguration: { AssignPublicIp: "DISABLED", Subnets: [ref("PrivateA"), ref("PrivateB")], SecurityGroups: [ref("AppSg")] } },
      LoadBalancers: [{ ContainerName: "app", ContainerPort: 3000, TargetGroupArn: ref("Targets") }],
      PropagateTags: "SERVICE",
      Tags: tags("app"),
    },
  };
  R.ScaleTarget = {
    Type: "AWS::ApplicationAutoScaling::ScalableTarget",
    DependsOn: ["Service"],
    Properties: { ServiceNamespace: "ecs", ScalableDimension: "ecs:service:DesiredCount", ResourceId: "service/bhojpatra/bhojpatra", MinCapacity: 1, MaxCapacity: 3 },
  };
  R.ScaleOnCpu = {
    Type: "AWS::ApplicationAutoScaling::ScalingPolicy",
    Properties: {
      PolicyName: "bhojpatra-cpu",
      PolicyType: "TargetTrackingScaling",
      ScalingTargetId: ref("ScaleTarget"),
      TargetTrackingScalingPolicyConfiguration: { TargetValue: 60, PredefinedMetricSpecification: { PredefinedMetricType: "ECSServiceAverageCPUUtilization" }, ScaleInCooldown: 300, ScaleOutCooldown: 60 },
    },
  };
  // AWS managed CloudFront policies (fixed ids).
  const CACHING_DISABLED = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad";
  const CACHING_OPTIMIZED = "658327ea-f89d-4fab-a63d-7e88639e58f6";
  const ALL_VIEWER_AND_CF_HEADERS = "33f36d7e-f396-46d9-90e0-52428a34d9dc";
  R.Cdn = {
    Type: "AWS::CloudFront::Distribution",
    Properties: {
      DistributionConfig: {
        Enabled: true,
        Comment: "Bhojpatra website",
        ...(CERT_ARN
          ? {
              Aliases: [DOMAIN, `www.${DOMAIN}`],
              ViewerCertificate: { AcmCertificateArn: CERT_ARN, SslSupportMethod: "sni-only", MinimumProtocolVersion: "TLSv1.2_2021" },
            }
          : {}),
        HttpVersion: "http2and3",
        IPV6Enabled: true,
        PriceClass: "PriceClass_200", // includes India
        Origins: [
          {
            Id: "app",
            DomainName: att("Alb", "DNSName"),
            CustomOriginConfig: { OriginProtocolPolicy: "http-only", HTTPPort: 80, OriginReadTimeout: 60, OriginKeepaliveTimeout: 5 },
            OriginCustomHeaders: [{ HeaderName: "X-Origin-Verify", HeaderValue: ORIGIN_SECRET }],
          },
        ],
        // Pages and APIs are never cached: every request reaches the app with all headers + cookies.
        DefaultCacheBehavior: {
          TargetOriginId: "app",
          ViewerProtocolPolicy: "redirect-to-https",
          AllowedMethods: ["GET", "HEAD", "OPTIONS", "PUT", "PATCH", "POST", "DELETE"],
          CachedMethods: ["GET", "HEAD"],
          Compress: true,
          CachePolicyId: CACHING_DISABLED,
          OriginRequestPolicyId: ALL_VIEWER_AND_CF_HEADERS,
        },
        // Build assets have content hashes in their names: safe to cache at the edge.
        CacheBehaviors: [
          { PathPattern: "/_next/static/*", TargetOriginId: "app", ViewerProtocolPolicy: "redirect-to-https", AllowedMethods: ["GET", "HEAD"], CachedMethods: ["GET", "HEAD"], Compress: true, CachePolicyId: CACHING_OPTIMIZED },
        ],
      },
      Tags: tags("cdn"),
    },
  };
}

const template = {
  AWSTemplateFormatVersion: "2010-09-09",
  Description: "Bhojpatra on AWS: network, RDS, S3, ECR, IAM, ECS Fargate + ALB + CloudFront (scripts/aws/stack.mjs)",
  Parameters: {
    NatAmi: { Type: "AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>", Default: "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64" },
    DbPublic: { Type: "String", AllowedValues: ["true", "false"], Default: "false" },
    AdminCidr: { Type: "String", Default: "127.0.0.1/32" },
  },
  Conditions: { DbIsPublic: { "Fn::Equals": [ref("DbPublic"), "true"] } },
  Resources: R,
  Outputs: {
    DbEndpoint: { Value: att("Db", "Endpoint.Address") },
    DbMasterSecretArn: { Value: att("Db", "MasterUserSecret.SecretArn") },
    BucketName: { Value: ref("Bucket") },
    EcrUri: { Value: sub(`\${AWS::AccountId}.dkr.ecr.\${AWS::Region}.amazonaws.com/${REPO}`) },
    DeployRoleArn: { Value: att("DeployRole", "Arn") },
    NatInstanceId: { Value: ref("NatHost") },
    ...(SERVICE
      ? {
          ServiceUrl: { Value: sub("https://${Cdn.DomainName}") },
          CdnDistributionId: { Value: ref("Cdn") },
          EcsCluster: { Value: ref("Cluster") },
          EcsService: { Value: att("Service", "Name") },
          AlbDns: { Value: att("Alb", "DNSName") },
          CdnDomain: { Value: att("Cdn", "DomainName") },
          ...(CERT_ARN ? { CustomDomain: { Value: `${DOMAIN},www.${DOMAIN}` } } : {}),
        }
      : {}),
  },
};

if (PRINT) {
  process.stdout.write(JSON.stringify(template, null, 2));
  process.exit(0);
}
const dir = mkdtempSync(path.join(os.tmpdir(), "bhojpatra-stack-"));
const file = path.join(dir, "stack.json");
writeFileSync(file, JSON.stringify(template, null, 2));
// NatAmi is passed every time: `cloudformation deploy` otherwise keeps a stack's previous parameter value.
const overrides = [`DbPublic=${DB_PRIVATE ? "false" : "true"}`, `AdminCidr=${myIp}/32`, `NatAmi=${template.Parameters.NatAmi.Default}`];

console.log(`Account ${ACCOUNT} · ${REGION} · stack ${STACK} (${existingStack ? existingStack.StackStatus : "new"})`);
console.log(`ECR repo ${REPO}: ${ownRepo ? "managed by this stack" : ecrExists ? "exists outside the stack, used as-is" : "will be created"} · GitHub OIDC: ${ownOidc ? "managed by this stack" : oidcArn ? "exists outside the stack" : "will be created"}`);
console.log(`RDS public: ${DB_PRIVATE ? "NO" : `yes, only from ${myIp}/32`} · website (ECS + CloudFront): ${SERVICE ? `yes, ${SECRET_NAMES.length} secrets wired${CERT_ARN ? `, serving ${DOMAIN} + www` : ""}` : "not yet"}`);
console.log(`Template: ${file}\n`);

if (!APPLY) {
  // Preview through a change set: shows exactly what would be added/changed/replaced.
  const name = `preview-${Date.now()}`;
  aws("cloudformation", "create-change-set", "--stack-name", STACK, "--change-set-name", name, "--change-set-type", existingStack ? "UPDATE" : "CREATE", "--template-body", `file://${file}`, "--capabilities", "CAPABILITY_IAM", "--parameters", ...overrides.map((o) => `ParameterKey=${o.split("=")[0]},ParameterValue=${o.split("=")[1]}`));
  try {
    execFileSync("aws", ["cloudformation", "wait", "change-set-create-complete", "--stack-name", STACK, "--change-set-name", name, "--region", REGION], { stdio: "ignore" });
  } catch {
    /* "no changes" also lands here */
  }
  const cs = awsJson("cloudformation", "describe-change-set", "--stack-name", STACK, "--change-set-name", name);
  if (cs.Status === "FAILED") console.log(/didn't contain changes|No updates/.test(cs.StatusReason) ? "No changes." : `Change set failed: ${cs.StatusReason}`);
  for (const c of cs.Changes || []) {
    const r = c.ResourceChange;
    console.log(`  ${r.Action.padEnd(7)} ${r.LogicalResourceId.padEnd(14)} ${r.ResourceType}${r.Replacement === "True" ? "  ⚠ REPLACEMENT" : ""}`);
  }
  aws("cloudformation", "delete-change-set", "--stack-name", STACK, "--change-set-name", name);
  if (!existingStack) aws("cloudformation", "delete-stack", "--stack-name", STACK); // a CREATE change set leaves an empty REVIEW_IN_PROGRESS stack
  console.log("\nPreview only. Re-run with --apply to make these changes.");
  process.exit(0);
}

console.log("Deploying (RDS creation takes ~10–15 minutes)…");
execFileSync("aws", ["cloudformation", "deploy", "--stack-name", STACK, "--template-file", file, "--capabilities", "CAPABILITY_IAM", "--no-fail-on-empty-changeset", "--parameter-overrides", ...overrides, "--tags", "app=bhojpatra", "--region", REGION], { stdio: "inherit" });
const out = awsJson("cloudformation", "describe-stacks", "--stack-name", STACK).Stacks[0].Outputs || [];
for (const o of out) console.log(`${o.OutputKey.padEnd(22)} ${o.OutputValue}`);
