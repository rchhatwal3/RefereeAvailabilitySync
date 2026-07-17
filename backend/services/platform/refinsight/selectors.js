// RefInsight DOM selectors - CENTRALIZED for owner calibration.
//
// !! HIGH UNCERTAINTY !!
// Unlike ArbiterSports (a well-known assigning platform), "RefInsight" could
// not be confirmed as a specific, reachable web application at build time.
// This adapter is therefore STRUCTURAL: it assumes RefInsight is a
// conventional web app with a username/password login and a calendar-style
// availability page, and mirrors the ArbiterWriter shape. NONE of the values
// below have been checked against a real site.
//
// Every value is marked // TODO-VERIFY. See MANUAL_TODOS.md - the owner must
// first confirm the real RefInsight URL, then capture and paste the real
// selectors here. If RefInsight's model differs (e.g. it stores AVAILABLE
// windows rather than UNAVAILABLE blocks), the read/write mapping in
// RefInsightWriter.js will need adjusting too.

export const refInsightSelectors = {
  loginUrl: 'https://app.refinsight.com/login', // TODO-VERIFY  (domain unconfirmed)
  availabilityUrl: 'https://app.refinsight.com/availability', // TODO-VERIFY

  login: {
    usernameInput: 'input[name="email"]', // TODO-VERIFY
    passwordInput: 'input[name="password"]', // TODO-VERIFY
    submitButton: 'button[type="submit"]' // TODO-VERIFY
  },

  availability: {
    blockItem: '[data-unavailable-block]', // TODO-VERIFY
    blockStartAttr: 'data-start', // TODO-VERIFY  (ISO datetime expected)
    blockEndAttr: 'data-end', // TODO-VERIFY

    addBlockButton: 'button[data-action="add-block"]', // TODO-VERIFY
    startDateInput: 'input[name="startDateTime"]', // TODO-VERIFY
    endDateInput: 'input[name="endDateTime"]', // TODO-VERIFY
    saveBlockButton: 'button[data-action="save"]', // TODO-VERIFY

    removeBlockButton: 'button[data-action="delete-block"]' // TODO-VERIFY
  }
};
