import '@testing-library/jest-dom';

// jsdom uses the main-thread canvas fallback.
jest.mock('./common/workers', () => ({}));
