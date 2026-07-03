// Reusable helpers for driving this app's react-aria components. The app's ids,
// data-collection and many class names are generated per render, so these anchor
// on stable semantics (name / role / data-slot / placeholder / visible label).
//
// Import into a spec:
//   import { setNumberField, selectComboBox, waitForModal } from "../support/react-aria";

// Pick a random element from an array.
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Escape a string so it can be used literally inside a RegExp.
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Reliably set the value of a react-aria NumberField. These are controlled React
// inputs that swallow Delete/selection keystrokes in their own key handler, so
// {selectall}, {del}, {moveToStart} and .clear() are all no-ops and typed digits
// land BEFORE the controlled "0" (e.g. 763 -> "7630"). The robust approach is to
// write through the browser's native value setter and dispatch a real "input"
// event, which is what React's onChange listens for. We then blur so the field
// commits/formats, and finally assert the value landed exactly.
//
// pickLast: when a selector matches multiple NumberFields (e.g. a product
// quantity field AND an "amount paid" field both use number-field-input),
// operate on the LAST match. We also scrollIntoView so fields lower in a fixed,
// internally-scrolled modal are actionable.
export function setNumberField(selector, value, { pickLast = false } = {}) {
  const str = String(value);
  const matches = cy.get(selector, { timeout: 20000 });
  (pickLast ? matches.last() : matches)
    .scrollIntoView()
    .should("be.visible")
    .then(($el) => {
      const input = $el[0];
      // Use the element's OWN window realm so the prototype matches.
      const win = input.ownerDocument.defaultView;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        win.HTMLInputElement.prototype,
        "value"
      ).set;
      nativeSetter.call(input, str);
      input.dispatchEvent(new win.Event("input", { bubbles: true }));
      input.dispatchEvent(new win.Event("change", { bubbles: true }));
      input.dispatchEvent(new win.FocusEvent("blur", { bubbles: true }));
    })
    .should("have.value", str);
}

// Open a react-aria Select (identified by the text shown in its value/trigger)
// and click its first option. The trigger id is react-aria generated and changes
// each render, so we anchor on the human-visible value text and walk up to the
// stable select__trigger button.
export function selectFirstOption(triggerText, { closeAfter = false } = {}) {
  // Alias the trigger button so we can reference it again even after the value
  // text changes (a multi-select updates its label once an option is picked, so
  // we can't re-find it by the original placeholder text).
  cy.contains('[data-slot="select-value"]', triggerText, { timeout: 20000 })
    .should("be.visible")
    .closest('button[data-slot="select-trigger"]')
    .as("selectTrigger");

  cy.get("@selectTrigger").click();

  // Options are rendered in a portal listbox with role="option".
  cy.get('[role="option"]', { timeout: 20000 })
    .first()
    .should("be.visible")
    .click();

  // Multi-select dropdowns stay open after a pick. Re-clicking the trigger fails
  // because the open popover lays an invisible overlay over the page (Cypress
  // reports the trigger "covered by <body>"). Pressing Escape closes it instead.
  if (closeAfter) {
    cy.get("body").type("{esc}");
    cy.get('[role="option"]').should("not.exist");
  }
}

// Select an option in a react-aria ComboBox identified by its input placeholder
// (e.g. "Select method", "Select status"). Clicking the input opens a portal
// listbox of role="option" items; we click the one whose visible <span> label
// matches EXACTLY (so "Cash" doesn't also match "Cash on Delivery", nor "Paid"
// match "Partial Paid"), then assert the input reflects the chosen value. The
// field can sit low in a fixed, internally-scrolled modal, so scroll it in first.
export function selectComboBox(placeholder, label) {
  cy.get(`input[placeholder="${placeholder}"]`, { timeout: 20000 })
    .scrollIntoView()
    .should("be.visible")
    .click();

  cy.contains('[role="option"] span', new RegExp(`^${escapeRegExp(label)}$`), {
    timeout: 20000,
  })
    .should("be.visible")
    .click();

  cy.get(`input[placeholder="${placeholder}"]`).should("have.value", label);
}

// Wait for a react-aria modal dialog to be fully open and alias it (default
// "modal"). Uses .last() so a lingering/closing modal from a prior step isn't
// matched instead of the freshly opened one. Returns the aliased chain.
export function waitForModal(alias = "modal") {
  return cy
    .get('[data-slot="modal-dialog"]', { timeout: 20000 })
    .last()
    .should("be.visible")
    .as(alias);
}
