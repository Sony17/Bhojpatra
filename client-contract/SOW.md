# STATEMENT OF WORK

**Schedule 1 to the Service Agreement**  
**Date:** 11 November 2026

This Statement of Work is between **ECOSYZ CORE SOLUTIONS PRIVATE LIMITED** (brand **Open Idea**) and **Norion India Pvt. Ltd.**, carrying on business as **Bhojpatra**. Words defined in the Service Agreement have the same meaning here.

> The Services are the major flows written in section 3. They come from the existing Bhojpatra product. A page that section 3 does not name is not included.

## 1. Project background and objectives

1.1 The Client carries on a business under the name Bhojpatra. The Client has asked the Provider to redesign the existing English-language product, migrate it to the Client’s AWS account, and deliver client and vendor applications for iOS and Android, with four months of support after acceptance.

1.2 The objective is a working product through which:

(a) a customer can create an account, browse vendors, venues and Baina Boxes, compare caterers, complete a feast booking and a single-stall booking, and pay by UPI or Razorpay; and

(b) a vendor can register, maintain the catalogues in section 3.3, and see incoming orders; and

(c) the Client can administer the modules in section 3.4, including coupons, campaigns, referrals, refunds and vendor payouts.

1.3 The objective is not a particular revenue, ranking, or regulatory certification. Those are not deliverables.

## 2. Commercial summary

| Item | Agreement |
|---|---|
| Who does the development | One dedicated developer for the four development months |
| How the work is split | Month 1: 40%. Month 2: 30%. Month 3: 20%. Month 4: 10% |
| Support | Four calendar months from the day after Final Acceptance |
| Price | ₹2,00,000, with no GST added, because the Provider is not registered for GST |
| Payment | Four monthly payments of ₹50,000, during the development months only. The first payment is an advance. Support months are not separately charged. |
| Month 1 advance | ₹50,000. Invoiced on or before signature. Paid in cleared funds before any work starts, and within seven days after the Effective Date. |
| Months 2, 3 and 4 | Invoiced on the first Business Day of that development month. Paid within seven days after that month begins. |
| Third-party costs | Paid by the Client, outside the ₹2,00,000 |
| Language of the product | English only |
| Content, logo, photographs | Supplied by the Client |
| Mobile technology | Chosen in writing during development month 1. Not chosen on the date of this draft. |

### 2.1 Development month 1: advance and five parallel tracks

The first ₹50,000 is an advance. The Provider does not start any track until that advance is received in cleared funds.

During development month 1 the Provider starts these five tracks at the same time. They are one body of work, not five separate prices. None of the five tracks is required to be finished in month 1. All five are required to be finished by the end of development month 4, together with the handover in section 16.

| Track | Started in month 1 | Finished by the end of month 4 |
|---|---|---|
| 1 | UI redesign of the website | Yes |
| 2 | UI redesign of the mobile applications | Yes |
| 3 | Migration of the existing product to the Client’s AWS account | Yes |
| 4 | Android applications, client side and vendor side | Yes |
| 5 | iOS applications, client side and vendor side | Yes |

Migration means moving the existing Bhojpatra website and its server-side application onto an AWS account that the Client owns and pays for, so that the functions in section 3 run there. It does not add a function that section 3 does not list.

The delivered product shall use a robust architecture. For this Agreement, that means a reasonably skilled developer can understand it, deploy it to the Client’s AWS account, and change one part without rewriting the whole product. It does not include a named infrastructure pattern, a response-time number, an uptime percentage, a load-test result, or a security certification. None of those was specified. This standard is tested at handover, not at the end of month 1.

## 3. What is included

The Services are the functions in this section 3, in English, on the website and on the four applications. The list is taken from the major flows in the existing Bhojpatra product as reviewed on 11 November 2026. An internal prototype page, including the ideation page and the test-links page, is not included.

### 3.1 Public website

(a) Home, occasions, categories, about, contact, careers, terms, and the refund-policy page, with the Client’s content.

(b) Vendor catalogue, vendor detail, and vendor menu.

(c) Compare caterers.

(d) Venue catalogue and venue detail.

(e) Baina Box and sweet-box marketplace.

(f) Service-package comparison, including the Silver, Gold and Platinum feast packages shown in the existing product.

(g) Customer account: sign up, sign in, password reset, profile, settings, booking list, and invoice view.

(h) Partner landing page.

### 3.2 Booking and payment flows

(a) Feast booking: package, menu, live stall, extras, essentials, review, and payment.

(b) Single-stall booking: menu, extras and essentials, cart, and payment.

(c) Venue selection and the venue booking fee where that fee is part of the feast checkout in the existing product.

(d) Payment by UPI and by Razorpay. The Client owns the merchant accounts and pays the gateway fees, including Razorpay fees and any UPI collection charges. The Provider integrates those methods. The Provider does not receive settlement funds.

### 3.3 Vendor side

(a) Vendor registration and the application the existing product uses for a vendor to submit the business, the catalogue, and the statutory documents the form already asks for.

(b) Vendor dashboard: services, orders, and the stall calendar where the vendor offers a stall.

(c) Vendor catalogue areas that the existing dashboard already configures: feast, single stall, Baina Boxes, live counters, extras, add-ons, and essentials.

(d) The vendor can see an incoming order from a booking made under section 3.2.

The vendor finances tab and the vendor reviews tab are marked in the existing product as not yet available. They are not included.

### 3.4 Admin

The admin area includes these modules, matching the existing admin navigation:

(a) dashboard;

(b) bookings;

(c) customers;

(d) vendors and vendor approvals;

(e) venues and venue approvals;

(f) menu moderation;

(g) service packages;

(h) coupons;

(i) campaigns;

(j) payments;

(k) settlements, including vendor payouts;

(l) refunds;

(m) reports;

(n) lead generation;

(o) support tickets;

(p) enquiries;

(q) referrals;

(r) content control for the public pages in section 3.1; and

(s) settings for occasions, serviceable locations, UPI collection, and the admin password.

### 3.5 Mobile applications

Four applications. Each client application covers the customer flows in sections 3.1 and 3.2 that can be completed on a phone: account, browse, feast booking, single-stall booking, venue browse, Baina Box browse, and payment. Each vendor application covers registration, the catalogue areas in section 3.3, and incoming orders.

| Application | Platform |
|---|---|
| Client application | iOS |
| Client application | Android |
| Vendor application | iOS |
| Vendor application | Android |

The build technology is chosen in writing during month 1. The Android and iOS tracks still start in month 1. If the Client does not approve or reject the Provider’s written technology proposal within seven Business Days, that proposal is deemed approved.

### 3.6 AWS, stores, and handover

On an AWS account that the Client owns and pays for, the Provider shall set up staging and production and shall migrate the product onto that account.

The Provider shall submit the four applications to the Apple App Store and Google Play. The Client owns the developer accounts and pays the store fees. A store’s review decision, delay, or rejection is outside the Provider’s control and extends only the store-listing date. It does not move the monthly invoices. The Provider’s obligation is to prepare the builds and make the submissions, and to correct a rejection that is caused by the Provider’s build.

Handover is one remote session of up to two hours, and the pack in section 16.

## 4. What is not included

The following are excluded. Each of them requires a Change Request and a revised price before any work on it starts.

| Excluded item | Note |
|---|---|
| Hindi, or any language other than English | The existing product contains some Hindi strings. Completing, translating, or maintaining Hindi is not part of the Services. |
| Vendor finances tab and vendor reviews tab | The existing product marks these as not yet available. |
| Internal prototype pages | The ideation page and the test-links page. |
| A function that section 3 does not list | |
| Copywriting, photography, logo design, illustration, stock-image licences | The Client supplies all of these. |
| Domain registration, registrar fees, email, SMS, WhatsApp, maps, analytics | The Client pays the supplier. |
| AWS consumption and AWS support plans | The Client pays AWS. |
| Razorpay fees, UPI charges, chargebacks, Apple and Google store fees | The Client pays those suppliers. Integration and store submission are included. |
| Search-engine ranking, advertising, and a promise of store featuring | |
| Penetration test, security audit, accessibility audit, load test | |
| Migration from a system other than the existing Bhojpatra product | |
| On-site work and travel | |
| Support after the four-month Support Period | |
| New features during support | |
| Training beyond the single handover session | |

## 5. Number of pages and screens

5.1 A fixed page count has not been agreed. Inventing one would misstate the scope.

5.2 During development month 1 the Provider shall propose an Approved Baseline: a list of website pages and application screens that are necessary to perform section 3, and no others.

5.3 The Approved Baseline may describe those pages and screens. It may not add a function, a language, an application, an integration, a booking type, or an environment that section 3 does not list. An addition is a Change Request.

5.4 The Client shall approve the baseline, or reject it with specific comments, within seven Business Days after receiving it. If the Client does not respond, the Provider’s proposed baseline is deemed approved. A later change is a Change Request.

## 6. Design and UI/UX

6.1 The Provider shall design the interface of the pages and screens in the Approved Baseline, using the logo and brand files the Client supplies.

6.2 The Client shall supply the logo, brand colours, and any required brand rules before design starts. If they are late, clause 10 of the Agreement applies.

6.3 The design milestone has the revision limit in section 13. Further visual changes are a Change Request.

6.4 The Provider does not supply a separate brand-identity project, a design system for other products, or printed material.

## 7. Frontend, backend, database and integrations

7.1 The website has a frontend and the server-side application required to perform section 3. The mobile applications talk to that application for account, browse, booking, catalogue, orders and payment.

7.2 The product includes the database required to store the records those functions create. The database runs in the Client’s AWS account, or on another service the Client pays for and names in the Approved Baseline. No database product is prescribed in this draft.

7.3 The included payment integrations are UPI and Razorpay. The Client shall provide test access and, before production use, live merchant access. The Provider is not a party to the Razorpay contract and does not receive settlement funds.

7.4 No other integration is included. Email delivery, SMS, WhatsApp, maps and analytics are excluded until a Change Request adds a named service and the Client opens the account.

7.5 The mobile technology is chosen during month 1 under section 3.5. The AWS services used for staging and production are named in the Approved Baseline.

## 8. Responsive design

8.1 The website shall be usable on a current desktop browser and a current mobile browser, in the versions of Chrome, Safari, Firefox and Edge that the Approved Baseline names.

8.2 The four applications are separate from the responsive website. A responsive page is not a substitute for an included application, and an application is not a promise of a native rewrite unless the Approved Baseline chooses a native technology.

8.3 Support for old browsers, tablets as a separate design, and feature phones is not included.

## 9. SEO and performance

9.1 The Provider shall implement the following, and only the following, technical items: a unique title and meta description on each public page where the Client supplies the text; URLs that a current browser can load over HTTPS on the Client’s production environment; and the responsive behaviour in section 8.

9.2 No search ranking is promised. No Core Web Vitals score, load-time number, or lighthouse score is agreed, because none was specified. If the Client wants a number, it must be added by a Change Request before the test milestone.

9.3 The Client supplies all public copy. The Provider does not write marketing pages beyond the interface text needed to operate the functions in section 3.

## 10. Hosting, deployment, domain and cost allocation

| Item | Owner | Who pays | Included in ₹2,00,000 |
|---|---|---|---|
| AWS account | Client | Client | No |
| Staging environment and deployment to it | Provider configures; Client owns the account | Client pays AWS | Configuration and deployment: yes. AWS bill: no |
| Production environment and deployment to it | Provider configures; Client owns the account | Client pays AWS | Configuration and deployment: yes. AWS bill: no |
| Domain name and registrar | Client | Client | No |
| DNS changes required for the deployment | Provider requests; Client controls the registrar | Client pays the registrar | The deployment work: yes |
| SSL on AWS, if issued through the Client’s AWS account | Provider configures | Client pays any AWS charge | Configuration: yes |
| Payment methods | Client owns the Razorpay and UPI accounts | Client pays Razorpay and UPI charges | Integration of UPI and Razorpay: yes. Fees: no |
| Apple and Google developer accounts and store fees | Client | Client | Submission of the four builds: yes. Fees: no |
| Source repository after Final Acceptance and full payment | Transferred to the Client’s nominated account | — | Transfer: yes |

The Provider shall not be required to put the production workload on the Provider’s own cloud account.

## 11. Deliverables

| # | Deliverable | When |
|---|---|---|
| 1 | Approved Baseline | Development month 1 |
| 2 | Design of the pages and screens in the baseline | Development month 1 |
| 3 | Website flows in sections 3.1 and 3.2 on staging | Development months 1 to 4. Started in month 1. |
| 4 | Admin modules in section 3.4, and UPI and Razorpay, on staging | Development months 1 to 4. Started in month 1. |
| 5 | Client and vendor applications | Development months 1 to 4. Started in month 1. Finished by the end of month 4. |
| 6 | Staging and production environments on the Client’s AWS account | Staging in month 1 or 2; production at handover |
| 7 | Production deployment of the website | Development month 4 |
| 8 | Release builds of the four applications | Development month 4 |
| 9 | Handover pack and one handover session | Development month 4 |
| 10 | Support for four months, within the hour cap | Support Period |

## 12. Development milestones, timeline and payment

The Development Term is four calendar months from the Commencement Date. Dates below are measured from that date. They move under clause 10 of the Agreement if the Client is late. The invoices do not move.

| Month | Work | Invoice | When it must be paid |
|---|---|---|---|
| Month 1 | Five parallel tracks under section 2.1: website UI redesign, mobile UI redesign, migration to the Client’s AWS account, Android client and vendor applications, and iOS client and vendor applications | ₹50,000 advance, no GST | Before any work, and within 7 days after the Effective Date |
| Month 2 | Continue the five tracks. No track is required to be finished in this month. | ₹50,000, no GST | Within 7 days after month 2 begins |
| Month 3 | Continue the five tracks. No track is required to be finished in this month. | ₹50,000, no GST | Within 7 days after month 3 begins |
| Month 4 | Finish all five tracks, test them, deploy production, submit the store builds, and hand over | ₹50,000, no GST | Within 7 days after month 4 begins |
| Support month 1 to 4 | Support under section 15 | No invoice. Already included. | — |

Work in a development month does not start until the invoice for that month has been received in cleared funds. Month 1 does not start at all until the first ₹50,000 is received.

## 13. Revision limits

13.1 The Client has **two consolidated rounds of written comments** on each of: the Approved Baseline, the design milestone, and each later build milestone. **[DRAFT TERM. Two rounds were not instructed as a number. They are included so that revision is not unlimited. Change the number before signature if it is wrong.]**

13.2 One round means one set of comments sent together. Comments sent in pieces over later days are a further round.

13.3 A comment that asks for something outside section 3 is not a revision. It is a Change Request.

13.4 After the two rounds, further changes are Change Requests.

## 14. Client review and approval

14.1 The Client’s representative shall give one set of comments, or an approval, within seven Business Days after a milestone is offered for review.

14.2 Silence for seven Business Days is acceptance under clause 17 of the Agreement.

14.3 The Client shall not withhold approval for a reason that is a Change Request or an exclusion.

14.4 Approvals are by email and are valid without a wet-ink signature.

## 15. Testing and acceptance criteria

15.1 The Provider shall test the functions in section 3 on staging before offering them for acceptance, and shall demonstrate the applications on the approved technology.

15.2 A function is accepted if a user can complete it in English, on staging or on the relevant build, using Client Materials, without a Defect that prevents completion of that function.

15.3 The acceptance tests are only these:

| Test | Pass |
|---|---|
| Customer account | A customer can register and sign in |
| Feast booking | A customer can move through package, menu, live stall, extras, essentials and review |
| Single stall | A customer can build a stall order and reach the cart |
| Venues and Baina Boxes | A customer can open a venue and a Baina Box listing |
| Compare | A customer can compare caterers |
| Payment | A customer can pay a test booking by UPI or Razorpay in test mode on staging, and in live mode on production if the Client has provided live access |
| Vendor | A vendor can register, edit a catalogue area in section 3.3, and see an incoming order |
| Admin | An admin can open each module named in section 3.4, including coupons, campaigns, referrals, refunds and settlements |
| Applications | Each of the four applications can complete its section 3.5 flows on its platform |
| Stores | The four builds have been submitted. Store approval is not itself an acceptance test |
| Environments | Staging and production exist on the Client’s AWS account, and the website is deployed to both by handover |
| Website devices | The website is usable on the browsers named in the Approved Baseline |

15.4 There is no acceptance test for speed, ranking, Hindi, store approval, the vendor finances tab, the vendor reviews tab, or any excluded item.

15.5 Production payment can be accepted only if the Client has provided the live gateway account in time. If the Client has not, the payment test is run in test mode and the live switch is a client dependency. The delivery date for the live switch moves. The Month 4 Fee does not.

## 16. Final handover

Handover is offered in development month 4, after the tests in section 15, and only if every Fee then due has been paid. The handover pack contains:

(a) the source code of the Commissioned Deliverables, transferred to a repository account the Client nominates;

(b) release builds of the four applications, and confirmation that each build was submitted to the relevant store;

(c) deployment notes sufficient for a reasonably skilled developer to deploy the website to the Client’s AWS account;

(d) the list of Open-Source Software and Third-Party Materials known to the Provider;

(e) a list of the Client’s accounts and credentials used in the build, with confirmation that production admin rights are the Client’s; and

(f) the handover session.

The Provider may retain an archive copy under the Agreement. Ownership of copyright passes only under clause 11.4 of the Agreement, after Final Acceptance and payment of the whole ₹2,00,000 in cleared funds.

## 17. Support

17.1 Support lasts four calendar months from the day after Final Acceptance, and only if the whole Fee has been paid.

17.2 Each support month includes sixteen Support Hours. Unused hours lapse. Bug fixes, text and image replacements, deployment help, and production checks all use those hours.

17.3 New features, a second booking flow, store submission, and the exclusions in section 4 are not support.

17.4 A failure caused by a Warranty and Support Exclusion is not a Defect and is not free work.

17.5 The Provider shall acknowledge a request within two Business Days where practicable. **[DRAFT TERM.]**

## 18. Client dependencies before and during the work

The Client shall supply, in time for the relevant month:

| When needed | Item |
|---|---|
| Before Commencement | Month 1 Fee in cleared funds; name of the Client’s representative |
| Month 1 | Logo, brand files, and the initial content for the pages in the baseline; AWS account with access for the Provider; choice, or approval, of the mobile technology |
| Month 2 | Catalogue and vendor content required for the staging website; remaining page copy |
| Month 3 | Payment-gateway test credentials |
| Month 4 | Payment-gateway live credentials, if a live payment test is wanted; domain and DNS access; the repository account to receive the source |

If an item is late, the affected delivery date moves. The next monthly invoice does not.

## 19. Sign-off

By signing, each party agrees that the Services are this Statement of Work and not any wider product.

**For Ecosyz Core Solutions Pvt. Ltd.** (Open Idea)

| | |
|---|---|
| Signature | |
| Name | Sony Yadav |
| Designation | Product Manager |
| Date | [DATE] |

**For Norion India Pvt. Ltd.** (Bhojpatra)

| | |
|---|---|
| Signature | |
| Name | [CLIENT SIGNATORY] |
| Designation | [CLIENT DESIGNATION] |
| Date | [DATE] |
