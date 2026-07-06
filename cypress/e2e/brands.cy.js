/// <reference types="cypress" />

// Brand creation flow for the Replyn ecommerce admin. Mirrors the category flow
// (see categories.cy.js): logs in once (cached cy.session, shared across specs),
// navigates directly to the brands page, opens the create-brand modal, fills a
// random name + description, uploads an image, submits, and verifies the new
// brand lands.
import { pick, waitForModal } from "../support/react-aria";

// Build a fresh, unique brand name on every run so repeat runs don't collide.
function randomBrandName() {
  const prefixes = [
    "Nova", "Apex", "Vertex", "Luma", "Onyx", "Zephyr", "Aura", "Cobalt",
    "Ridge", "Halo", "Meridian", "Atlas",
  ];
  const suffixes = [
    "Works", "Labs", "Co", "Collective", "Studio", "Supply", "Goods", "Brands",
    "Craft", "House",
  ];
  const suffix = Math.floor(Math.random() * 100000); // keeps names unique
  return `${pick(prefixes)} ${pick(suffixes)} #${suffix}`;
}

// Build a short, random one-line brand description (the field is optional).
function randomDescription() {
  const words = [
    "trusted", "brand", "quality", "products", "handpicked", "everyday",
    "essentials", "great", "value", "premium", "range", "wide", "reliable",
    "affordable", "popular", "signature", "picks", "for", "every", "need",
  ];
  const len = 8 + Math.floor(Math.random() * 5); // 8-12 words
  const parts = [];
  for (let i = 0; i < len; i++) parts.push(pick(words));
  const sentence = parts.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

describe("Replyn - Brand Creation", () => {
  // Restore the cached login before every test (instant after the first).
  beforeEach(() => {
    cy.login();
  });

  it("creates a brand from the brands page", () => {
    // Step 1: go straight to the brands page by URL — same pattern the passing
    // category/product/order flows use. The sidebar nav item lives in a
    // collapsed/clipped container that isn't reliably clickable, so direct
    // navigation is the robust route.
    cy.visit("/ecommerce/brands");
    cy.url({ timeout: 20000 }).should("include", "/ecommerce/brands");

    // Step 2: open the create-brand modal. This is the primary button whose
    // label reads "Create Brand" (icon + text). Anchor on the stable data-slot +
    // variant classes plus the exact label.
    cy.contains(
      'button[data-slot="button"].button--primary',
      /create\s*brand/i,
      { timeout: 20000 }
    )
      .should("be.visible")
      .click();

    // Wait for the modal to be fully open, then scope all field interactions to
    // it (avoids matching anything on the page behind the overlay).
    waitForModal("brandModal");

    // Step 3: fill a random brand name. The field is unique by name attribute;
    // scoped to the modal for safety.
    const brandName = randomBrandName();
    cy.get("@brandModal")
      .find('input[name="name"][data-slot="input"]', { timeout: 20000 })
      .should("be.visible")
      .clear()
      .type(brandName);

    // Step 4: fill a random description in the optional description textarea.
    const description = randomDescription();
    cy.get("@brandModal")
      .find('textarea[name="description"][data-slot="textarea"]', { timeout: 20000 })
      .should("be.visible")
      .clear()
      .type(description, { delay: 0 });

    // Step 5: upload an image via the hidden file input inside the drag-&-drop
    // zone. The input is visually hidden, so force the selection. Reuse the
    // existing product.png fixture.
    cy.get("@brandModal")
      .find('input[type="file"]', { timeout: 20000 })
      .selectFile("cypress/fixtures/product.png", { force: true });

    // Step 6: submit. The modal footer has "Cancel" and a primary "Create"
    // button (the opener behind the overlay reads "Create Brand"; the submit is
    // just "Create"). Scope to the modal alias and match "Create" exactly so it
    // can't match the "Create Brand" opener.
    cy.get("@brandModal")
      .contains('button[data-slot="button"].button--primary', /^\s*create\s*$/i, {
        timeout: 20000,
      })
      .should("be.visible")
      .click();

    // Step 7: a successful create CLOSES the modal — the real success signal. If
    // the modal stays open, the submission was blocked and this fails.
    cy.get('[data-slot="modal-dialog"]', { timeout: 20000 }).should("not.exist");

    // Step 8: verify the new brand is present on the brands page. (A stronger
    // row-level assertion can be added once the list-row HTML is confirmed.)
    cy.contains(brandName, { timeout: 20000 })
      .scrollIntoView()
      .should("be.visible");
  });
});
