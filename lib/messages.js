import { money } from "./money";

const MAX_LISTED_ITEMS = 6; // longer lists make the message hard to read

const joinList = (parts) =>
  parts.length < 3 ? parts.join(" and ") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;

// What the amount includes besides the food, such as "tax and tip".
const extrasOf = ({ tax, tip }) => joinList([tax > 0 && "tax", tip > 0 && "tip"].filter(Boolean));

// The message for one person.
// person: { name, owed, items: [{ name, shared }] }, amounts in cents.
export function requestMessage(person, bill) {
  const extras = extrasOf(bill);
  const opening = `Hi ${person.name}, your share ${bill.title ? `for ${bill.title}` : "of the bill"} is ${money(person.owed)}`;

  if (!person.items.length || person.items.length > MAX_LISTED_ITEMS) {
    return `${opening}${extras ? `, ${extras} included` : ""}. Thank you!`;
  }
  const listed = joinList(person.items.map((it) => (it.shared ? `a share of ${it.name}` : it.name)));
  return `${opening}. That's for ${listed}${extras ? `, plus ${extras}` : ""}. Thank you!`;
}

// One message for a group chat that shows who owes the payer what.
export function summaryMessage(payer, others, bill) {
  return [
    `${bill.title || "Our bill"}: ${money(bill.total)} total, paid by ${payer.name}.`,
    ...others.map((p) => `${p.name} owes ${money(p.owed)}`),
  ].join("\n");
}
