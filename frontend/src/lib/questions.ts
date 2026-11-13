// Questions the assistant is known to handle, grouped by what they are about. Each one is close to an
// example in backend/app/prompts/sql_prompt.yaml, and tests/test_queries.py runs every one of those examples.

export interface QuestionGroup {
  topic: string;
  reads: string;
  questions: string[];
}

export const LIBRARY: QuestionGroup[] = [
  {
    topic: "Occupancy and vacancy",
    reads: "property_summary",
    questions: [
      "Which properties have the lowest occupancy?",
      "How many vacant units do we have?",
      "Show me properties with occupancy below 90 percent",
      "Which property has the most vacant units?",
      "How many units are vacant and not yet leased?",
    ],
  },
  {
    topic: "Rent",
    reads: "property_summary",
    questions: [
      "What is the average rent across all properties?",
      "Which property has the highest average rent?",
      "What is the rent range at Winners Circle?",
      "What is the average rent at The Halden?",
    ],
  },
  {
    topic: "Residents and balances",
    reads: "lease_charges",
    questions: [
      "How many residents do we have?",
      "Which residents have the highest balance?",
      "What is the total amount owed across all properties?",
      "Show me residents at Canfield Park with a balance",
    ],
  },
  {
    topic: "Leases",
    reads: "lease_charges",
    questions: [
      "Which leases expire in the next 90 days?",
      "Which residents are moving out soon?",
      "Show me residents who moved in this year",
      "Which leases at The Ellsworth expire in 90 days?",
    ],
  },
  {
    topic: "Charges",
    reads: "charge_code_summary",
    questions: [
      "Which charge code generates the most revenue?",
      "What is the total parking revenue?",
      "Show me all charge codes with negative amounts",
      "Show me the revenue breakdown for The Halden",
    ],
  },
  {
    topic: "Deposits and applicants",
    reads: "summary_groups",
    questions: [
      "What is the total security deposit held?",
      "Which properties have the most future applicants?",
      "Show me security deposits broken down by property",
    ],
  },
  {
    topic: "Whole portfolio",
    reads: "property_summary",
    questions: ["Show me a summary of all properties", "Show me the breakdown of each property by building"],
  },
];

export const STARTERS = [
  "Which properties have the lowest occupancy?",
  "How many vacant units do we have?",
  "Which residents have the highest balance?",
  "Which leases expire in the next 90 days?",
];

/**
 * Questions worth asking about one property. A property whose rent roll lists totals only has no resident rows,
 * so it gets the questions its availability report can answer.
 */
export function propertyQuestions(name: string, hasResidentRows: boolean): string[] {
  return hasResidentRows
    ? [`What is the average rent at ${name}?`, `Show me residents at ${name} with a balance`, `Which leases at ${name} expire in 90 days?`, `Show me the revenue breakdown for ${name}`]
    : [`What is the occupancy of ${name}?`, `How many vacant units does ${name} have?`, `What is the security deposit for ${name}?`, `Show me future applicants for ${name}`];
}
