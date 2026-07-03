// Custom Cypress commands.

// cy.login() — authenticate once and cache the session ACROSS specs. The first
// call runs the UI login and caches cookies + local/session storage under the
// email key; later calls (in any spec) restore it instantly via cy.session, so
// every isolated test starts logged in without repeating the UI login.
//
// Credentials come from cypress.env.json (git-ignored). Copy
// cypress.env.example.json to cypress.env.json and fill it in.
Cypress.Commands.add("login", () => {
  const email = Cypress.env("email");
  const password = Cypress.env("password");

  if (!email || !password) {
    throw new Error(
      "Missing test credentials. Copy cypress.env.example.json to " +
        "cypress.env.json and set email/password."
    );
  }

  cy.session(
    email,
    () => {
      cy.visit("/auth/sign-in");

      // Email
      cy.get('input[type="email"], input[name="email"], input[id="email"]')
        .first()
        .should("be.visible")
        .clear()
        .type(email);

      // Password
      cy.get('input[type="password"], input[name="password"], input[id="password"]')
        .first()
        .should("be.visible")
        .clear()
        .type(password, { log: false });

      // Submit
      cy.contains("button", /log\s*in|sign\s*in/i)
        .should("be.visible")
        .click();

      // Confirm we left the sign-in page.
      cy.url({ timeout: 20000 }).should("not.include", "/auth/sign-in");
    },
    { cacheAcrossSpecs: true }
  );
});
