// Reads the list of websites that may call the API from a browser.
// The value comes from CORS_ORIGIN, as a comma separated list.
export const getAllowedOrigins = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);