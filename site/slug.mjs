// A short, safe id from a name: lower case letters, digits and single dashes (used for photo slots, WS-PH-7).
export const slug = text => String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
