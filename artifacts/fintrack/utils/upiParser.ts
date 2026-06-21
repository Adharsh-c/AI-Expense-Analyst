import { Category } from "@/context/FinanceContext";

const NEEDS_KEYWORDS = [
  "electricity", "electric", "water", "gas", "rent", "lic", "insurance",
  "hospital", "clinic", "medicine", "pharmacy", "grocery", "groceries",
  "supermarket", "reliance fresh", "more", "big bazaar", "dmart",
  "jio", "airtel", "bsnl", "vodafone", "vi", "broadband", "wifi",
  "society", "maintenance", "school", "college", "fee", "emi",
];

const WANTS_KEYWORDS = [
  "zomato", "swiggy", "dunzo", "blinkit", "zepto", "instamart",
  "amazon", "flipkart", "myntra", "ajio", "meesho", "nykaa",
  "pvr", "inox", "bookmyshow", "netflix", "hotstar", "prime",
  "spotify", "youtube", "paytm movies", "uber", "ola", "rapido",
  "cafe", "restaurant", "bar", "pub", "hotel", "resort",
  "ikea", "croma", "reliance digital", "apple", "samsung",
];

export interface ParsedUPI {
  amount: number;
  merchant: string;
  category: Category;
  p2pFlag: boolean;
  raw: string;
}

export function parseUPISMS(text: string): ParsedUPI | null {
  if (!text || text.trim().length === 0) return null;

  const lower = text.toLowerCase();

  // Extract amount
  const amountPatterns = [
    /(?:debited?|paid|sent|transferred?|spent)\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:debited?|paid|deducted|charged)/i,
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i,
  ];

  let amount = 0;
  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      amount = parseFloat(match[1].replace(/,/g, ""));
      break;
    }
  }

  if (amount <= 0) return null;

  // Extract merchant
  let merchant = "Unknown";
  let p2pFlag = false;

  const upiMatch = text.match(/(?:to|towards)\s+([a-zA-Z0-9._\-@]+@[a-zA-Z]+)/i);
  const merchantMatch = text.match(/(?:at|to|for|towards|merchant:?\s*)([A-Za-z][A-Za-z0-9\s&.'_-]{1,30})/i);

  if (upiMatch) {
    const upiId = upiMatch[1].toLowerCase();
    // Known brand UPI IDs
    const brandMatch = WANTS_KEYWORDS.find((k) => upiId.includes(k)) ||
                       NEEDS_KEYWORDS.find((k) => upiId.includes(k));
    if (brandMatch) {
      merchant = brandMatch.charAt(0).toUpperCase() + brandMatch.slice(1);
    } else {
      // Likely P2P — extract name portion before @
      const namePart = upiId.split("@")[0].replace(/[0-9._-]/g, " ").trim();
      merchant = namePart ? namePart.charAt(0).toUpperCase() + namePart.slice(1) : upiId;
      p2pFlag = true;
    }
  } else if (merchantMatch) {
    merchant = merchantMatch[1].trim();
  }

  // Determine category
  let category: Category = "wants";
  const merchantLower = merchant.toLowerCase();
  const textLower = text.toLowerCase();

  const isNeeds = NEEDS_KEYWORDS.some(
    (k) => merchantLower.includes(k) || textLower.includes(k)
  );
  const isWants = WANTS_KEYWORDS.some(
    (k) => merchantLower.includes(k) || textLower.includes(k)
  );

  if (p2pFlag) {
    category = "wants";
  } else if (isNeeds && !isWants) {
    category = "needs";
  } else if (isWants) {
    category = "wants";
  }

  return { amount, merchant, category, p2pFlag, raw: text };
}
