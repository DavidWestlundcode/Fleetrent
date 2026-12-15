// The FleetOS plans: shown on /priser and used in the structured data on / and /priser.
// Prices are per month, excluding VAT.
export const PLANS = [
  {
    name: 'Start',
    price: 1495,
    usersIncluded: 2,
    extraUserPrice: 349,
    machines: 'Upp till 100',
    support: 'Standard',
    highlighted: false,
  },
  {
    name: 'Basic',
    price: 2499,
    usersIncluded: 5,
    extraUserPrice: 305,
    machines: 'Upp till 100',
    support: 'Standard',
    highlighted: true,
  },
  {
    name: 'Premium',
    price: 3999,
    usersIncluded: 10,
    extraUserPrice: 99,
    machines: 'Obegränsat',
    support: 'Prioriterad',
    highlighted: false,
  },
];
