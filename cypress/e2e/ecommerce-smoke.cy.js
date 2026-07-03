/// <reference types="cypress" />

// Shared, app-agnostic react-aria interaction helpers. Login is a custom command
// (cy.login) registered in support/commands.js.
import {
  pick,
  setNumberField,
  selectFirstOption,
  selectComboBox,
  waitForModal,
} from "../support/react-aria";

// Customer selected when creating an order.
const CUSTOMER_NAME = "anweshan rai";

// The four payment methods to exercise, one order each. We anchor on the
// human-visible option label (not the react-aria generated id/data-key), using
// exact matching so "Cash" can't accidentally match "Cash on Delivery".
const PAYMENT_METHODS = ["Cash", "Online", "Cash on Delivery", "Other"];

// Payment statuses to exercise. "Partial Paid" reveals an extra "amount paid"
// field that the other two statuses don't (handled in createOrder).
const PAYMENT_STATUSES = ["Paid", "Pending", "Partial Paid"];

// Amount entered in the "amount paid" field that appears for "Partial Paid".
const PARTIAL_AMOUNT_PAID = 100;

// Delivery methods to exercise. This is the outermost loop dimension, so the
// full matrix is DELIVERY_METHODS x PAYMENT_STATUSES x PAYMENT_METHODS.
// "Self Pickup" is the form default (no extra steps). "Manual delivery" is a
// radio-style option that reveals a delivery-charge field and an address form
// (handled in createOrder).
const DELIVERY_METHODS = ["Self Pickup", "Manual delivery"];

// Values entered for "Manual delivery".
const DELIVERY_CHARGE = 100;
const DELIVERY_ADDRESS_LINE1 = "Lazimpat";
const DELIVERY_CITY = "kathmandu";

// Format a number the way the products list renders prices: comma thousands
// separators and always two decimals (e.g. 1000 -> "1,000.00", 305 -> "305.00").
// The cell shows "NPR<nbsp>1,000.00"; we assert on the numeric portion only so
// the non-breaking space in the "NPR" prefix can't break the match.
const formatPrice = (n) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Build a fresh, unique product name on every run.
function randomProductName() {
  const adjectives = [
    "Classic", "Premium", "Vintage", "Modern", "Rustic", "Elegant",
    "Cozy", "Sleek", "Bold", "Handcrafted", "Organic", "Luxury",
  ];
  const colors = [
    "White", "Black", "Navy", "Crimson", "Olive", "Charcoal",
    "Ivory", "Teal", "Amber", "Slate",
  ];
  const nouns = [
    "T-Shirt", "Hoodie", "Sneakers", "Backpack", "Wallet", "Cap",
    "Jacket", "Mug", "Notebook", "Water Bottle", "Sunglasses", "Scarf",
  ];
  const suffix = Math.floor(Math.random() * 100000); // keeps names unique
  return `${pick(adjectives)} ${pick(colors)} ${pick(nouns)} #${suffix}`;
}

// Build a random product description of ~200 words.
function randomDescription(wordCount = 200) {
  const words = [
    "premium", "quality", "crafted", "durable", "comfortable", "stylish",
    "versatile", "lightweight", "breathable", "elegant", "modern", "classic",
    "designed", "everyday", "essential", "soft", "sustainable", "material",
    "perfect", "occasion", "timeless", "refined", "signature", "collection",
    "detail", "finish", "reliable", "affordable", "trendy", "unique",
    "handcrafted", "smooth", "vibrant", "compact", "functional", "seamless",
    "fabric", "texture", "design", "value", "experience", "performance",
    "comfort", "fashion", "wardrobe", "statement", "innovation", "care",
  ];
  const sentences = [];
  let remaining = wordCount;
  while (remaining > 0) {
    const len = Math.min(remaining, 8 + Math.floor(Math.random() * 7)); // 8-14 words
    const parts = [];
    for (let i = 0; i < len; i++) parts.push(pick(words));
    let sentence = parts.join(" ");
    sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
    sentences.push(sentence);
    remaining -= len;
  }
  return sentences.join(" ");
}

// Activate the "Manual delivery" option and fill its revealed fields. This must
// run BEFORE selecting the payment status: the delivery-charge field is another
// react-aria NumberField (same selector as the product quantity and the
// "amount paid" field), so we fill it while the amount-paid field doesn't exist
// yet -> it's the last number field and pickLast targets it cleanly.
function selectManualDelivery() {
  // Click the radio-style "Manual delivery" label to activate it.
  cy.contains('[data-slot="label"]', /manual delivery/i, { timeout: 20000 })
    .scrollIntoView()
    .should("be.visible")
    .click();

  // A delivery-charge NumberField appears; enter the charge (see note above for
  // why pickLast is correct here).
  setNumberField('input[data-slot="number-field-input"]', DELIVERY_CHARGE, {
    pickLast: true,
  });
  // Pressing Enter commits the charge; without it the value doesn't register.
  // At this point (before payment status) the last number field is this charge.
  cy.get('input[data-slot="number-field-input"]').last().type("{enter}");

  // A delivery-address form appears; fill the required fields. These are unique
  // by their name attribute, so no ambiguity.
  cy.get('input[name="address.addressLine1"]', { timeout: 20000 })
    .scrollIntoView()
    .should("be.visible")
    .clear()
    .type(DELIVERY_ADDRESS_LINE1);

  cy.get('input[name="address.city"]', { timeout: 20000 })
    .scrollIntoView()
    .should("be.visible")
    .clear()
    .type(DELIVERY_CITY);
}

// Create a single order for the given payment method + status + delivery method:
// go to the orders page, open the create-order form, pick the first listed
// product + our customer + delivery method + payment method + payment status,
// then submit and wait for the modal to close.
function createOrder(method, status, delivery) {
  // Go to the orders page fresh each time (robust across loop iterations).
  cy.visit("/ecommerce/orders");
  cy.url({ timeout: 20000 }).should("include", "/ecommerce/orders");

  // Wait for the list to render before doing anything. This ensures React has
  // hydrated: clicking "Create Order" too early (right after the visit, before
  // hydration) lands but doesn't open the modal, leaving it mounted at
  // opacity:0 -> the visibility wait below then times out.
  cy.get('tbody[data-slot="table-body"]', { timeout: 20000 }).should("exist");

  // Open the create-order form. This is the md primary button (NOT the
  // full-width submit button that appears later in the form, which also reads
  // "Create order").
  cy.contains(
    'button[data-slot="button"].button--md.button--primary:not(.button--full-width)',
    /create\s*order/i,
    { timeout: 20000 }
  )
    .should("be.visible")
    .click();

  // Wait for the create-order modal to be fully open before interacting.
  waitForModal("orderModal");

  // Select the first listed product from INSIDE the modal, independent of its
  // name. Each product is a clickable row: a <div role="button"> that wraps a
  // product avatar image, the name, and the price. We grab the first such row
  // (one that contains an avatar image), which reliably picks the first product
  // no matter what it's called. Scoping to the modal also avoids matching
  // anything on the page behind it, which the overlay would otherwise cover.
  cy.get("@orderModal")
    .find('div[role="button"]', { timeout: 20000 })
    .filter(':has(img.avatar__image)')
    .first()
    .should("be.visible")
    .click();

  // Select the customer by name.
  cy.contains("button", CUSTOMER_NAME, { timeout: 20000 })
    .should("be.visible")
    .click();

  // Delivery method. "Self Pickup" is the form default (no action). "Manual
  // delivery" needs activating + extra fields; do it before the payment status
  // so its delivery-charge number field is unambiguous (see selectManualDelivery).
  if (delivery === "Manual delivery") {
    selectManualDelivery();
  }

  // Select the payment method (react-aria ComboBox, placeholder "Select method").
  selectComboBox("Select method", method);

  // Select the payment status (react-aria ComboBox, placeholder "Select status").
  selectComboBox("Select status", status);

  // "Partial Paid" reveals an extra "amount paid" NumberField that the other
  // statuses don't. The selector also matches the product's quantity NumberField,
  // so pickLast targets the amount-paid field (the last one, at the bottom).
  if (status === "Partial Paid") {
    setNumberField(
      'input[data-slot="number-field-input"]',
      PARTIAL_AMOUNT_PAID,
      { pickLast: true }
    );
    // Pressing Enter commits the amount; without it the value doesn't register
    // and submitting too fast drops it.
    cy.get('input[data-slot="number-field-input"]').last().type("{enter}");
  }

  // Submit the order via the full-width "Create order" button.
  cy.contains(
    'button[data-slot="button"].button--full-width',
    /create\s*order/i,
    { timeout: 20000 }
  )
    .should("be.visible")
    .click();

  // A successful create CLOSES the modal — this is the real success signal (a
  // URL check would be a false positive since we were already on the orders
  // page). If the modal stays open, the submission was blocked and this fails.
  cy.get('[data-slot="modal-dialog"]', { timeout: 20000 }).should("not.exist");

  // Back on the orders list.
  cy.get('tbody[data-slot="table-body"]', { timeout: 20000 }).should("exist");
}

describe("Replyn - Ecommerce Smoke Test", () => {
  // Restore the cached login before every test (instant after the first).
  beforeEach(() => {
    cy.login();
  });

  // Runs once: log in, then create and verify a fresh product before the orders
  // run. Order tests still select the first listed product in the modal.
  before(() => {
    cy.login();

    // ============================================================
    // ADD PRODUCT — create and verify a fresh product before the orders run.
    // (The order flow still selects the FIRST listed product in the create-order
    // modal, not necessarily this one.)
    // ============================================================
    // Step 2: navigate to the products page
    cy.visit("/ecommerce/products");
    cy.url({ timeout: 20000 }).should("include", "/ecommerce/products");

    // Step 3: locate the "Add Product" button and click it.
    cy.contains('button[data-slot="button"].button--primary', /add\s*product/i, {
      timeout: 20000,
    })
      .should("be.visible")
      .click();

    // Step 4: fill in a random product name.
    const productName = randomProductName();
    cy.get('input[name="name"][data-slot="input"]', { timeout: 20000 })
      .should("be.visible")
      .clear()
      .type(productName);

    // Step 5: fill in a random ~200-word product description.
    const description = randomDescription(200);
    cy.get('textarea[name="description"][data-slot="textarea"]', { timeout: 20000 })
      .should("be.visible")
      .clear()
      .type(description, { delay: 0 });

    // Step 6: open the "Select categories" dropdown, pick the first option,
    // then click the trigger again to close the multi-select.
    selectFirstOption("Select categories", { closeAfter: true });

    // Step 7: open the "Select brand" dropdown and pick the first option.
    selectFirstOption("Select brand");

    // Step 8: enter prices.
    const sellingPrice = 100 + Math.floor(Math.random() * 900);
    const listPrice = sellingPrice + 1 + Math.floor(Math.random() * 500);
    setNumberField('input[name="sellingPrice"][data-slot="input"]', sellingPrice);
    setNumberField('input[name="listPrice"][data-slot="input"]', listPrice);

    // Step 9: upload one image via the drag-&-drop zone.
    cy.get('input[type="file"]', { timeout: 20000 })
      .selectFile("cypress/fixtures/product.png", { force: true });

    // Step 10: enter the weight.
    setNumberField('input[name="weight"][data-slot="input"]', 2);

    // Step 11: click Save to create the product.
    cy.contains('button[data-slot="button"].button--primary', /^\s*save\s*$/i, {
      timeout: 20000,
    })
      .should("be.visible")
      .click();

    // Step 12: verify the newly created product appears in the list.
    cy.url({ timeout: 20000 }).should("include", "/ecommerce/products?page=1");
    cy.get('tbody[data-slot="table-body"]', { timeout: 20000 }).should("exist");
    cy.get('tbody[data-slot="table-body"] tr[data-slot="table-row"]', {
      timeout: 20000,
    })
      .should("have.length.greaterThan", 0)
      .first()
      .should("be.visible");

    cy.contains('tr[data-slot="table-row"]', productName, { timeout: 20000 })
      .scrollIntoView()
      .within(() => {
        cy.get('td[data-column-index="1"] img.avatar__image')
          .should("have.attr", "alt", productName)
          .and("have.attr", "src")
          .and("match", /^https?:\/\//);
        cy.get('td[data-column-index="2"] h6').should("contain.text", productName);
        cy.get('td[data-column-index="2"] p').should("contain.text", description);
        cy.get('td[data-column-index="3"] h6').should(
          "contain.text",
          formatPrice(sellingPrice)
        );
        cy.get('td[data-column-index="3"] p.line-through').should(
          "contain.text",
          formatPrice(listPrice)
        );
      });
    // ============================================================
    // END ADD PRODUCT
    // ============================================================
  });

  // ---- One test per (delivery x payment status x payment method) ----
  // Full matrix = deliveries x statuses x methods = 2 x 3 x 4 = 24 tests. Each
  // combination is its own it(), so one failing order reports independently and
  // doesn't block the others.
  DELIVERY_METHODS.forEach((delivery) => {
    PAYMENT_STATUSES.forEach((status) => {
      PAYMENT_METHODS.forEach((method) => {
        it(`creates order — ${delivery} / ${status} / ${method}`, () => {
          createOrder(method, status, delivery);
        });
      });
    });
  });
});
