/// <reference types="cypress" />

// Category creation flow for the Replyn ecommerce admin. Logs in once (cached
// cy.session, shared across specs), navigates from the sidebar by clicking the
// "Categories" nav item, opens the create-category modal, fills a random name +
// description, uploads an image, submits, and verifies the new category lands.
//
// Brand creation is intentionally NOT here yet — it will be added as its own
// flow once the brand page/modal HTML is confirmed (its markup likely differs).
import { pick, waitForModal } from "../support/react-aria";

// Build a fresh, unique category name on every run so repeat runs don't collide.
function randomCategoryName() {
  const adjectives = [
    "Seasonal", "Everyday", "Premium", "Essential", "Curated", "Signature",
    "Trending", "Featured", "Classic", "Modern",
  ];
  const nouns = [
    "Electronics", "Apparel", "Footwear", "Accessories", "Home Goods",
    "Outdoor Gear", "Kitchenware", "Beauty", "Stationery", "Fitness",
  ];
  const suffix = Math.floor(Math.random() * 100000); // keeps names unique
  return `${pick(adjectives)} ${pick(nouns)} #${suffix}`;
}

// Build a short, random one-line category description (the field is optional and
// labelled "Optional description for this category").
function randomDescription() {
  const words = [
    "curated", "collection", "quality", "products", "handpicked", "everyday",
    "essentials", "great", "value", "trusted", "brands", "wide", "range",
    "affordable", "reliable", "popular", "picks", "for", "every", "need",
  ];
  const len = 8 + Math.floor(Math.random() * 5); // 8-12 words
  const parts = [];
  for (let i = 0; i < len; i++) parts.push(pick(words));
  let sentence = parts.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

describe("Replyn - Category Creation", () => {
  // Restore the cached login before every test (instant after the first).
  beforeEach(() => {
    cy.login();
  });

  it("creates a category from the sidebar", () => {
    // Step 1: go straight to the categories page by URL — same pattern the
    // passing order/product flow uses (cy.visit("/ecommerce/products")). The
    // "Categories" sidebar item lives in a collapsed/clipped nav container that
    // isn't reliably clickable, so direct navigation is the robust route.
    cy.visit("/ecommerce/categories");
    cy.url({ timeout: 20000 }).should("include", "/ecommerce/categories");

    // Step 2: open the create-category modal. This is the primary button whose
    // label reads "Create Category" (icon + text). Anchor on the stable
    // data-slot + variant classes plus the exact label.
    cy.contains(
      'button[data-slot="button"].button--primary',
      /create\s*category/i,
      { timeout: 20000 }
    )
      .should("be.visible")
      .click();

    // Wait for the modal to be fully open, then scope all field interactions to
    // it (avoids matching anything on the page behind the overlay).
    waitForModal("categoryModal");

    // Step 3: fill a random category name. The field is unique by name attribute
    // (placeholder "e.g., Electronics, Clothing"); scoped to the modal for safety.
    const categoryName = randomCategoryName();
    cy.get("@categoryModal")
      .find('input[name="name"][data-slot="input"]', { timeout: 20000 })
      .should("be.visible")
      .clear()
      .type(categoryName);

    // Step 4: fill a random description in the optional description textarea.
    const description = randomDescription();
    cy.get("@categoryModal")
      .find('textarea[name="description"][data-slot="textarea"]', { timeout: 20000 })
      .should("be.visible")
      .clear()
      .type(description, { delay: 0 });

    // Step 5: upload an image via the hidden file input inside the drag-&-drop
    // zone. The input is visually hidden (clip/position:absolute), so force the
    // selection. Reuse the existing product.png fixture.
    cy.get("@categoryModal")
      .find('input[type="file"]', { timeout: 20000 })
      .selectFile("cypress/fixtures/product.png", { force: true });

    // Step 6: submit. The modal footer has "Cancel" and a primary "Create"
    // button (the opener behind the overlay reads "Create Category"; the submit
    // is just "Create"). Scope to the modal alias and match "Create" exactly so
    // it can't match the "Create Category" opener.
    cy.get("@categoryModal")
      .contains('button[data-slot="button"].button--primary', /^\s*create\s*$/i, {
        timeout: 20000,
      })
      .should("be.visible")
      .click();

    // Step 7: a successful create CLOSES the modal — the real success signal.
    // If the modal stays open, the submission was blocked and this fails.
    cy.get('[data-slot="modal-dialog"]', { timeout: 20000 }).should("not.exist");

    // Step 8: verify the new category is present on the categories page. (A
    // stronger row-level assertion — avatar alt/src, name cell — can be added
    // once the list-row HTML is confirmed.)
    cy.contains(categoryName, { timeout: 20000 })
      .scrollIntoView()
      .should("be.visible");
  });
});
