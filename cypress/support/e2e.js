// Cypress support file - loaded automatically before every spec.
// Add global hooks, custom commands, or imports here.

import "./commands";

// The application under test occasionally throws uncaught React errors (e.g.
// minified React error #520) that are unrelated to what these tests exercise.
// By default Cypress fails the current test on any uncaught app exception;
// returning false here prevents those app-side errors from failing our tests
// while still letting assertion failures surface normally.
Cypress.on("uncaught:exception", (err) => {
  // Ignore known React runtime errors thrown by the app.
  if (/Minified React error|Hydration|hydrat/i.test(err.message)) {
    return false;
  }
  // Let anything unexpected fail the test.
  return undefined;
});
