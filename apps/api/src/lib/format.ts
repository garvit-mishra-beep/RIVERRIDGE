export function formatPaise(paise: number): string {
  const inr = (paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `₹${inr}`;
}
