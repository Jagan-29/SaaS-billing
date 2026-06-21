// jest-dom matchers are only needed for component tests that render the DOM.
// They're safe to import in a node environment as long as jsdom-dependent
// matchers aren't invoked by non-DOM tests.
if (typeof window !== 'undefined') {
  require('@testing-library/jest-dom');
}
