import test from "node:test";
import assert from "node:assert/strict";
import {
  DIETARY_SPECIALITIES,
  cleanDietarySpecialities,
  dietarySpecialityNames,
  matchesDietarySearch,
} from "./dietarySpecialities";

test("the six homepage diets are offered", () => {
  assert.deepEqual(
    DIETARY_SPECIALITIES.map((d) => d.en),
    ["Jain Food", "Vegan", "Satvik Food", "Gluten-Free", "Health & Low-Oil", "Diabetic-Friendly"],
  );
});

test("cleanDietarySpecialities keeps known ids, drops meat-free ones for a non-veg kitchen", () => {
  assert.deepEqual(cleanDietarySpecialities(["vegan", "JAIN", "bogus", "jain", 3]), ["jain", "vegan"]);
  assert.deepEqual(cleanDietarySpecialities(["jain", "gluten-free"], "non-veg"), ["gluten-free"]);
  assert.deepEqual(cleanDietarySpecialities("jain"), []);
});

test("every homepage tile's search finds a vendor with that diet", () => {
  // components/sections/DietaryTypes.tsx: q=Jain / Vegan / Satvik / Gluten-Free / Healthy / Sugar-Free
  const cases: [string, string][] = [
    ["jain", "jain"], ["vegan", "vegan"], ["satvik", "satvik"],
    ["gluten-free", "gluten-free"], ["healthy", "healthy"], ["diabetic", "sugar-free"],
  ];
  for (const [id, q] of cases) assert.ok(matchesDietarySearch([id], q), `${id} ← ${q}`);
  assert.equal(matchesDietarySearch(["jain"], "biryani"), false);
  assert.deepEqual(dietarySpecialityNames(["vegan", "x"]), ["Vegan"]);
});
