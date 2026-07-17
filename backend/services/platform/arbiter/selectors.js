// ArbiterSports DOM selectors - CENTRALIZED so the owner can calibrate
// them in one place. Every value here is BEST-EFFORT and unverified: this
// code was written without access to a real ArbiterSports account, so the
// selectors are educated guesses based on the platform's general structure.
//
// Each selector below is marked // TODO-VERIFY. See MANUAL_TODOS.md for how
// to capture the real selectors from your logged-in pages and paste them in.
//
// Reference URLs are also guesses; ArbiterSports is known to live under
// arbitersports.com / app.arbitersports.com.

export const arbiterSelectors = {
  // Where the login form lives.
  loginUrl: 'https://app.arbitersports.com/', // TODO-VERIFY

  // The availability calendar page (once logged in).
  availabilityUrl: 'https://app.arbitersports.com/official/availability', // TODO-VERIFY

  login: {
    usernameInput: 'input[name="username"]', // TODO-VERIFY
    passwordInput: 'input[name="password"]', // TODO-VERIFY
    submitButton: 'button[type="submit"]' // TODO-VERIFY
  },

  availability: {
    // A repeated element, one per existing unavailability block already on
    // the calendar. Each should expose its start/end via data attributes
    // (adjust attribute names below to match reality).
    blockItem: '[data-availability-block]', // TODO-VERIFY
    blockStartAttr: 'data-start', // TODO-VERIFY  (ISO datetime expected)
    blockEndAttr: 'data-end', // TODO-VERIFY

    // Controls for creating a new unavailability block.
    addBlockButton: 'button[data-action="add-unavailable"]', // TODO-VERIFY
    startDateInput: 'input[name="start"]', // TODO-VERIFY
    endDateInput: 'input[name="end"]', // TODO-VERIFY
    saveBlockButton: 'button[data-action="save-block"]', // TODO-VERIFY

    // On an existing block element, the control that removes it.
    removeBlockButton: 'button[data-action="remove-block"]' // TODO-VERIFY
  }
};
