/** Phase 1 calculators, password generator and word counter: single
 * source for prerendered routes, copy, FAQs, AEO facts, related links
 * and llms entries. Formula + worked example come from the approved plan
 * (sections 3B, 3C, 4.4, 4.5, 4.6); every page states them visibly. */
export const PHASE1_TOOLS = [
  {
    "id": "calculators",
    "name": "All Calculators",
    "title": "Free Online Calculators — Percentage, GPA, BMI & More | ToolsCresta",
    "meta": "Free online calculators for percentage, GPA, CGPA, age, BMI, EMI, discount, dates, units and more. Instant answers in your browser, no sign-up.",
    "intro": "All ToolsCresta calculators in one place: percentage and marks, GPA and CGPA for students, age and date tools, BMI, EMI and interest, discount and tip, time, units, fractions, averages and a scientific calculator. Every calculator has its own page with the formula, a worked example and FAQs, and every answer is worked out live in your browser — nothing you type is sent anywhere.",
    "formula": "Each calculator shows its own formula on its page, so you can check the maths instead of trusting a black box.",
    "example": "For example, the Percentage Calculator shows that 680 out of 850 marks is 80%, and the CGPA Calculator weights each semester by its credit hours.",
    "quick": "ToolsCresta has 15 free calculators — percentage, GPA, CGPA, age, BMI, EMI, discount, tip, date difference, time, unit converter, scientific, fraction, average and interest. Each one is free, needs no sign-up, and calculates instantly in your browser with the formula and a worked example on the page.",
    "steps": [
      "Pick a calculator from the cards on this page or the Calculators menu.",
      "Type your numbers — the answer updates as you type.",
      "Check the formula and worked example under the calculator.",
      "Copy the result or open a related calculator."
    ],
    "uses": [
      "Work out marks percentage, GPA and CGPA at semester end.",
      "Check a loan EMI, discount or tip before you pay.",
      "Convert units, dates and time without installing an app."
    ],
    "faqs": [
      {
        "q": "Which calculators does ToolsCresta have?",
        "a": "Percentage, GPA, CGPA, age, BMI, EMI/loan, discount, tip, date difference, time, unit converter, scientific, fraction, average and interest calculators — 15 in total, each on its own page."
      },
      {
        "q": "Are the calculators free?",
        "a": "Yes. Every calculator is free with no sign-up, no watermark and no daily limit, because the maths runs in your browser."
      },
      {
        "q": "Is there a currency converter?",
        "a": "No. Live exchange rates need a paid, reliable data feed, and a wrong rate can cost you money, so ToolsCresta does not guess currency rates."
      },
      {
        "q": "Do the calculators work on mobile?",
        "a": "Yes. Inputs are large tap targets with numeric keyboards, and the layout is tested at 360px wide."
      }
    ],
    "related": [
      "/percentage-calculator/",
      "/gpa-calculator/",
      "/cgpa-calculator/",
      "/bmi-calculator/",
      "/emi-calculator/"
    ],
    "limit": "No currency or tax calculator: live rates and tax slabs change, and a wrong figure would mislead you.",
    "comparison": "Choose ToolsCresta for 15 free calculators with formulas and worked examples and no sign-up. Choose a specialist finance or tax service for regulated advice, which these calculators do not claim to give."
  },
  {
    "id": "percentage-calculator",
    "name": "Percentage Calculator",
    "title": "Percentage Calculator Online Free — Marks & Percentage Change | ToolsCresta",
    "meta": "Calculate percentage, marks percentage and percentage increase or decrease instantly. Free, no sign-up, formula and examples included.",
    "intro": "Calculate percentage online free in three modes: find a percent of a number, find what percent one number is of another (the marks percentage every student needs), or find percentage increase and decrease between an old and a new value. The answer updates as you type, with the formula and a worked example below so you can check it by hand.",
    "formula": "Percentage = (Part ÷ Whole) × 100. Percent of a number: Y × X ÷ 100. Percentage change = ((New − Old) ÷ Old) × 100.",
    "example": "Total marks 850, obtained 680: (680 ÷ 850) × 100 = 80%. A price rising from 2,000 to 2,500 is ((2,500 − 2,000) ÷ 2,000) × 100 = 25% increase.",
    "quick": "To calculate marks percentage, divide obtained marks by total marks and multiply by 100 — 680 out of 850 is 80%. This free percentage calculator also finds a percent of any number and percentage increase or decrease, instantly in your browser with no sign-up.",
    "steps": [
      "Choose a mode: percent of a number, what percent, or percentage change.",
      "Type the two numbers.",
      "Read the live answer and the plain-words meaning under it.",
      "Copy the result if you need it elsewhere."
    ],
    "uses": [
      "Marks percentage for school, college and university results.",
      "Price increase or decrease in percent for shopping and business.",
      "Discount and growth figures checked in seconds."
    ],
    "faqs": [
      {
        "q": "How do I calculate marks percentage?",
        "a": "Divide obtained marks by total marks, then multiply by 100. For 680 out of 850: (680 ÷ 850) × 100 = 80%."
      },
      {
        "q": "How do I find percentage increase?",
        "a": "Subtract the old value from the new value, divide by the old value, and multiply by 100. From 2,000 to 2,500 is a 25% increase."
      },
      {
        "q": "What percentage is 680 of 850?",
        "a": "80%. Use the “X is what % of Y” mode with X = 680 and Y = 850."
      },
      {
        "q": "Can percentage be more than 100%?",
        "a": "Yes, when the part is bigger than the whole — for example 150 is 150% of 100, which happens with growth figures."
      }
    ],
    "related": [
      "/calculators/",
      "/discount-calculator/",
      "/gpa-calculator/",
      "/average-calculator/",
      "/fraction-calculator/"
    ],
    "limit": "The whole (or old value) cannot be zero, because dividing by zero has no meaningful percentage.",
    "comparison": "Choose ToolsCresta for marks percentage plus increase/decrease in one free page with the formula shown. Choose a spreadsheet when you need percentages for hundreds of rows at once."
  },
  {
    "id": "gpa-calculator",
    "name": "GPA Calculator",
    "title": "GPA Calculator Online Free — Semester GPA with Credit Hours | ToolsCresta",
    "meta": "Calculate your semester GPA free. Add subjects, credit hours and grades — instant result on the 4.0 scale, with grade-points table.",
    "intro": "Calculate your semester GPA free by adding each subject with its credit hours and grade. The calculator multiplies credit hours by grade points, adds every subject, and divides by total credit hours — the same weighted method universities use, so a 4-credit subject counts more than a 1-credit lab. Choose the 4.0 scale (default), 5.0 or 10 scale, or type your university’s exact grade points per subject.",
    "formula": "GPA = Sum(Credit Hours × Grade Points) ÷ Total Credit Hours. On the 4.0 scale: A = 4.0, A- = 3.7, B+ = 3.3, B = 3.0, B- = 2.7, C+ = 2.3, C = 2.0, C- = 1.7, D+ = 1.3, D = 1.0, F = 0.0.",
    "example": "Math 3 credits grade A (4.0), English 3 credits grade B+ (3.3), Physics 4 credits grade B (3.0): points = 12 + 9.9 + 12 = 33.9, credits = 10, GPA = 33.9 ÷ 10 = 3.39.",
    "quick": "To calculate GPA, multiply each subject’s credit hours by its grade points, add them up, and divide by total credit hours. This free GPA calculator does it live on the 4.0 scale (5.0 and 10 also available) with no sign-up.",
    "steps": [
      "Add a row for each subject.",
      "Enter credit hours and pick the grade, or type exact grade points.",
      "Add or remove rows as needed.",
      "Read your semester GPA, total credits and quality points."
    ],
    "uses": [
      "Check your semester GPA before the result card arrives.",
      "See how one weak subject pulls the weighted average down.",
      "Plan which subjects to improve next semester."
    ],
    "faqs": [
      {
        "q": "How is GPA calculated?",
        "a": "GPA = Sum(Credit Hours × Grade Points) ÷ Total Credit Hours. A 3-credit A contributes 12 quality points; divide the total by all credit hours."
      },
      {
        "q": "What is a good GPA?",
        "a": "On a 4.0 scale, 3.5 and above is generally strong, 3.0–3.49 is good, and below 2.0 is usually academic warning territory — exact rules differ by university."
      },
      {
        "q": "Does every university use the same grade scale?",
        "a": "No. Many use 4.0, some use 5.0 or 10, and grade points for A- or B+ vary. Pick your scale above, or type your university’s exact points in each row."
      },
      {
        "q": "Do failed subjects count in GPA?",
        "a": "Usually yes: an F adds 0 quality points but its credit hours still count in the denominator, which is why one F hurts. Check your university policy for repeat rules."
      }
    ],
    "related": [
      "/calculators/",
      "/cgpa-calculator/",
      "/percentage-calculator/",
      "/average-calculator/",
      "/word-counter/"
    ],
    "limit": "Grade points differ between universities; confirm your scale before treating the result as official.",
    "comparison": "Choose ToolsCresta to weight subjects by credit hours on 4.0, 5.0 or 10 scales for free. Choose your university portal for the official transcript GPA, which this calculator cannot replace."
  },
  {
    "id": "cgpa-calculator",
    "name": "CGPA Calculator",
    "title": "CGPA Calculator Online Free — Cumulative GPA Calculator | ToolsCresta",
    "meta": "Calculate CGPA from semester GPAs and credit hours free. Accurate weighted CGPA in seconds, with a simple-average mode.",
    "intro": "Calculate your CGPA free from each semester’s GPA and credit hours. The accurate method weights every semester by its credit hours, because a semester with 18 credits should count more than one with 12. If you do not know the credit hours, switch to simple-average mode — the page tells you plainly that the weighted result is the more accurate one.",
    "formula": "CGPA = Sum(Semester GPA × Semester Credit Hours) ÷ Total Credit Hours. Simple mode: CGPA = average of all semester GPAs.",
    "example": "Semester 1: GPA 3.20, 15 credits. Semester 2: GPA 3.50, 18 credits. Semester 3: GPA 3.39, 16 credits. CGPA = (48 + 63 + 54.24) ÷ 49 = 165.24 ÷ 49 = 3.37.",
    "quick": "To calculate CGPA, multiply each semester GPA by that semester’s credit hours, add the results, and divide by total credit hours. This free CGPA calculator does the weighted maths live, with a simple-average mode if you do not know your credits.",
    "steps": [
      "Add a row for each completed semester.",
      "Enter the semester GPA and its total credit hours.",
      "Or switch to simple-average mode and enter GPAs only.",
      "Read your CGPA and total credit hours."
    ],
    "uses": [
      "Track your cumulative GPA across semesters.",
      "Check scholarship or internship CGPA cut-offs.",
      "See what next semester’s GPA you need to reach a target CGPA."
    ],
    "faqs": [
      {
        "q": "What is the difference between GPA and CGPA?",
        "a": "GPA is one semester’s grade point average. CGPA is the cumulative average across all semesters, weighted by credit hours."
      },
      {
        "q": "How do I convert CGPA to percentage?",
        "a": "There is no single formula — every university converts differently. A rough estimate on a 4.0 scale is CGPA ÷ 4 × 100, so 3.37 is roughly 84%, but your university’s official conversion is the one that counts."
      },
      {
        "q": "What CGPA is considered good?",
        "a": "On a 4.0 scale, 3.5+ is strong for scholarships and competitive jobs, 3.0+ is good, and many employers shortlist around 3.0. Requirements vary."
      },
      {
        "q": "Why is weighted CGPA more accurate than a simple average?",
        "a": "Semesters carry different credit hours. Weighting stops a light 12-credit semester from counting the same as a heavy 18-credit one."
      }
    ],
    "related": [
      "/calculators/",
      "/gpa-calculator/",
      "/percentage-calculator/",
      "/average-calculator/",
      "/word-counter/"
    ],
    "limit": "Percentage conversion is only a rough estimate; every university uses its own formula.",
    "comparison": "Choose ToolsCresta for credit-hour-weighted CGPA plus a clearly labelled simple-average mode. Choose your university for the official CGPA and percentage conversion."
  },
  {
    "id": "age-calculator",
    "name": "Age Calculator",
    "title": "Age Calculator Online Free — Calculate Age from Date of Birth | ToolsCresta",
    "meta": "Calculate your exact age in years, months and days free. Next birthday countdown and day of birth included.",
    "intro": "Calculate exact age from date of birth in years, months and days using real calendar maths — month lengths and leap years included, not a rough divide-by-365 shortcut. You also get total days and weeks lived, the weekday you were born on, and a countdown to your next birthday. Pick any “age on” date to find age on a past or future day, for forms and eligibility checks.",
    "formula": "Age = chosen date − date of birth, counted in calendar years, then months, then days.",
    "example": "Born 15 March 2005, checked on 2 January 2027: age is 21 years, 9 months and 18 days. The next birthday is 15 March 2027.",
    "quick": "Enter your date of birth to get your exact age in years, months and days, plus total days lived and days until your next birthday. This free age calculator uses real calendar maths and needs no sign-up.",
    "steps": [
      "Pick your date of birth.",
      "Leave “age on” as today, or choose another date.",
      "Read age in years, months and days, plus total days and weeks.",
      "See your next birthday and the countdown to it."
    ],
    "uses": [
      "Fill age fields on admission, job and ID forms correctly.",
      "Check eligibility age on a specific cutoff date.",
      "Count days until a birthday for planning."
    ],
    "faqs": [
      {
        "q": "How old am I today?",
        "a": "Enter your date of birth above and the calculator shows your exact age today in years, months and days."
      },
      {
        "q": "How many days until my birthday?",
        "a": "The result shows your next birthday date and the exact number of days remaining."
      },
      {
        "q": "Can I calculate age on a past or future date?",
        "a": "Yes. Change the “age on” date to any day — useful for eligibility cutoffs and historical questions."
      },
      {
        "q": "How is exact age calculated?",
        "a": "By calendar subtraction: full years first, then full months, then remaining days, respecting month lengths and leap years."
      }
    ],
    "related": [
      "/calculators/",
      "/date-difference-calculator/",
      "/time-calculator/",
      "/percentage-calculator/"
    ],
    "limit": "Dates use the Gregorian calendar; a 29 February birthday is counted on 1 March in non-leap years.",
    "comparison": "Choose ToolsCresta for exact calendar age with birthday countdown, free. Choose an official document when a form needs legally recorded date of birth."
  },
  {
    "id": "bmi-calculator",
    "name": "BMI Calculator",
    "title": "BMI Calculator Online Free — Body Mass Index Calculator | ToolsCresta",
    "meta": "Calculate your BMI free in metric or imperial units and see your healthy weight range. Formula and category table included.",
    "intro": "Calculate your Body Mass Index (BMI) free from weight and height, in metric (kg and cm) or imperial (lb, feet and inches). You get the BMI number, its category — underweight, normal, overweight or obese — and the healthy weight range for your height. BMI is a general screening number, not a diagnosis: it does not separate muscle from fat, so athletes and pregnant people should not rely on it alone.",
    "formula": "BMI = Weight (kg) ÷ (Height (m) × Height (m)). Categories: below 18.5 underweight, 18.5–24.9 normal, 25–29.9 overweight, 30 and above obese.",
    "example": "Weight 70 kg, height 175 cm (1.75 m): BMI = 70 ÷ (1.75 × 1.75) = 70 ÷ 3.0625 = 22.9 — Normal.",
    "quick": "BMI is weight in kilograms divided by height in metres squared — 70 kg at 1.75 m gives a BMI of 22.9, in the normal range. This free BMI calculator works in metric and imperial units and shows your healthy weight range.",
    "steps": [
      "Choose metric or imperial units.",
      "Enter your weight and height.",
      "Read your BMI and category.",
      "Check the healthy weight range for your height."
    ],
    "uses": [
      "A quick general health screening number at home.",
      "Track BMI change over months of diet or training.",
      "Understand which category a clinic chart would place you in."
    ],
    "faqs": [
      {
        "q": "What is a healthy BMI?",
        "a": "For most adults, 18.5 to 24.9 is the normal range. Below 18.5 is underweight, 25–29.9 overweight, and 30 or more obese."
      },
      {
        "q": "Is BMI accurate for athletes?",
        "a": "Not always. Muscle weighs more than fat, so muscular athletes can score “overweight” while being lean. Waist measurement and body-fat tests add context."
      },
      {
        "q": "Does BMI work for children?",
        "a": "Children and teens use age-and-sex percentile charts, not the adult categories on this page. Ask a paediatrician for the right chart."
      },
      {
        "q": "Is this medical advice?",
        "a": "No. General information only, not medical advice. Talk to a doctor about your personal health."
      }
    ],
    "related": [
      "/calculators/",
      "/age-calculator/",
      "/unit-converter/",
      "/percentage-calculator/"
    ],
    "limit": "General information only, not medical advice.",
    "comparison": "Choose ToolsCresta for a free BMI with healthy weight range in both unit systems. Choose a clinician for personal health assessment, which BMI alone cannot give."
  },
  {
    "id": "emi-calculator",
    "name": "EMI / Loan Calculator",
    "title": "EMI Calculator Online Free — Loan Monthly Installment Calculator | ToolsCresta",
    "meta": "Calculate loan EMI, total interest and a year-by-year repayment schedule free. Home, car and personal loans.",
    "intro": "Calculate your loan EMI (equated monthly installment) free from loan amount, annual interest rate and term in years or months. Along with the monthly installment you get total repayment, total interest, and a year-by-year table showing how much principal and interest you pay each year and the balance left — so you can see exactly what a longer term costs you in extra interest.",
    "formula": "EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan amount, r is the monthly rate (annual rate ÷ 12 ÷ 100) and n is the number of monthly payments.",
    "example": "Loan 1,000,000 at 12% a year for 5 years (60 months): r = 0.01, EMI ≈ 22,244 per month. Total repayment ≈ 1,334,667, of which interest ≈ 334,667.",
    "quick": "EMI is calculated from loan amount, monthly interest rate and number of payments — 1,000,000 at 12% for 5 years is about 22,244 a month. This free EMI calculator shows total interest and a year-by-year schedule with no sign-up.",
    "steps": [
      "Enter the loan amount.",
      "Enter the annual interest rate in percent.",
      "Set the term in years or months.",
      "Read the monthly EMI, total interest and yearly schedule."
    ],
    "uses": [
      "Compare home, car and personal loan offers honestly.",
      "See how a longer term lowers EMI but raises total interest.",
      "Plan a monthly budget around a real installment figure."
    ],
    "faqs": [
      {
        "q": "How is EMI calculated?",
        "a": "EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where r is the monthly interest rate and n the number of monthly payments. Early payments are mostly interest; later ones mostly principal."
      },
      {
        "q": "Why does a longer term lower the EMI but cost more overall?",
        "a": "Spreading principal over more months shrinks each payment, but interest is charged for longer, so total interest grows."
      },
      {
        "q": "Does the EMI include bank fees and insurance?",
        "a": "No. Processing fees, insurance and taxes are extra and differ by bank. Estimate only — bank terms can differ."
      },
      {
        "q": "What happens if the interest rate is 0%?",
        "a": "The EMI is simply loan amount divided by months, with zero total interest."
      }
    ],
    "related": [
      "/calculators/",
      "/interest-calculator/",
      "/discount-calculator/",
      "/percentage-calculator/"
    ],
    "limit": "Estimate only — bank fees, insurance and exact terms can differ.",
    "comparison": "Choose ToolsCresta for EMI plus total interest and a yearly schedule, free. Choose your bank’s official offer letter for the binding installment."
  },
  {
    "id": "discount-calculator",
    "name": "Discount Calculator",
    "title": "Discount Calculator Online Free — Sale Price Calculator | ToolsCresta",
    "meta": "Calculate discount amount and final sale price instantly, or work out the discount percent from two prices. Free online.",
    "intro": "Calculate a sale price free: enter the original price and discount percent to see how much you save and the final price. Or switch modes and enter original and final prices to find the discount percentage a shop is really giving. Useful in sales where “up to 70% off” signs hide the actual saving on the item in your hand.",
    "formula": "Discount amount = Original price × Discount% ÷ 100. Final price = Original price − Discount amount. Reverse: Discount% = ((Original − Final) ÷ Original) × 100.",
    "example": "Price 5,000 with 30% off: saving = 5,000 × 30 ÷ 100 = 1,500, final price = 3,500.",
    "quick": "A 30% discount on 5,000 saves 1,500 and leaves a final price of 3,500. This free discount calculator works both ways — percent to price, and two prices to percent — instantly in your browser.",
    "steps": [
      "Choose “find final price” or “find discount %”.",
      "Enter the original price and the discount or final price.",
      "Read the saving and final price in large numbers.",
      "Copy the result before you pay."
    ],
    "uses": [
      "Check sale prices in shops and online stores.",
      "Verify the real percent behind a “was / now” price tag.",
      "Work out student, staff or member discount prices."
    ],
    "faqs": [
      {
        "q": "What does 30% off mean?",
        "a": "You save 30% of the original price and pay 70%. On 5,000, that is 1,500 saved and 3,500 to pay."
      },
      {
        "q": "How do I combine two discounts, like 30% then extra 10%?",
        "a": "Apply them one after another, not added: 5,000 → 3,500 after 30%, then 3,150 after extra 10%. The total saving is 37%, not 40%."
      },
      {
        "q": "How do I find the discount percent from two prices?",
        "a": "Use the second mode: ((Original − Final) ÷ Original) × 100. From 5,000 to 3,500 is 30% off."
      },
      {
        "q": "Can discount be more than 100%?",
        "a": "No — 100% off means free. A final price below zero is not a discount."
      }
    ],
    "related": [
      "/calculators/",
      "/percentage-calculator/",
      "/tip-calculator/",
      "/emi-calculator/"
    ],
    "limit": "Taxes and delivery charges are not included in the sale price.",
    "comparison": "Choose ToolsCresta for both discount directions with the saving shown plainly. Choose the shop receipt for taxes and charges added at checkout."
  },
  {
    "id": "tip-calculator",
    "name": "Tip Calculator",
    "title": "Tip Calculator Online Free — Split Bill Calculator | ToolsCresta",
    "meta": "Calculate tip and split the bill between friends free. 10%, 15% and 20% quick buttons plus your own percent.",
    "intro": "Calculate a tip and split the bill free: enter the bill amount, tap 10%, 15% or 20% (or type your own percent), and say how many people are sharing. You get the tip amount, the total bill, and exactly what each person pays — no awkward maths at the table while everyone waits.",
    "formula": "Tip = Bill × Tip% ÷ 100. Total = Bill + Tip. Per person = Total ÷ Number of people.",
    "example": "Bill 4,000, tip 10%, 4 people: tip = 400, total = 4,400, each person pays 1,100.",
    "quick": "A 10% tip on a 4,000 bill is 400, making 4,400 total — split between 4 people, that is 1,100 each. This free tip calculator splits any bill instantly with no sign-up.",
    "steps": [
      "Enter the bill amount.",
      "Tap a tip percent or type your own.",
      "Enter how many people are splitting.",
      "Read the tip, total and per-person share."
    ],
    "uses": [
      "Split a restaurant bill fairly between friends.",
      "Tip delivery riders and service staff a fair percent.",
      "Check a service charge already added to the bill."
    ],
    "faqs": [
      {
        "q": "How much tip should I give?",
        "a": "10% is common for everyday service, 15% for good service and 20% for excellent service, but local custom varies — tip what the service deserved."
      },
      {
        "q": "How do I split a bill equally?",
        "a": "Add the tip to the bill, then divide by the number of people. This calculator shows the per-person amount directly."
      },
      {
        "q": "Should I tip on the total including tax?",
        "a": "Many people tip on the pre-tax subtotal; others tip on the full bill. Either is acceptable — the difference is usually small."
      },
      {
        "q": "What if a service charge is already added?",
        "a": "Check the bill first. If service charge is included, extra tip is optional."
      }
    ],
    "related": [
      "/calculators/",
      "/discount-calculator/",
      "/percentage-calculator/",
      "/average-calculator/"
    ],
    "limit": "Local tipping custom varies; the percent is always your choice.",
    "comparison": "Choose ToolsCresta for tip plus equal split in one free page. Choose a payment app when you need to actually collect each share."
  },
  {
    "id": "date-difference-calculator",
    "name": "Date Difference Calculator",
    "title": "Date Difference Calculator Online Free — Days Between Dates | ToolsCresta",
    "meta": "Calculate days, weeks, months and working days between two dates free. Calendar-accurate, no sign-up.",
    "intro": "Calculate the difference between two dates free: total days, weeks and remaining days, the same gap in years, months and days, and working days with weekends removed. Calendar-accurate across month lengths and leap years, so deadline counts, notice periods and “how many days since” questions get an exact answer instead of a guess.",
    "formula": "Difference = end date − start date in calendar days. Working days count Monday to Friday, including both the start and end dates.",
    "example": "1 January 2027 to 15 March 2027 is 73 days (2027 is not a leap year) — 10 weeks and 3 days.",
    "quick": "From 1 January 2027 to 15 March 2027 there are 73 days, or 10 weeks and 3 days. This free date difference calculator also counts working days and needs no sign-up.",
    "steps": [
      "Pick the start date.",
      "Pick the end date.",
      "Read total days, weeks and the years-months-days gap.",
      "Check working days if weekends should not count."
    ],
    "uses": [
      "Count days to a deadline, exam or event.",
      "Work out notice periods and contract durations.",
      "Find how many working days a project really has."
    ],
    "faqs": [
      {
        "q": "How many days are between two dates?",
        "a": "Pick both dates above; the calculator subtracts them on the real calendar, including leap years."
      },
      {
        "q": "How are working days counted?",
        "a": "Monday to Friday only, including both the start and end dates. Public holidays are not removed because they differ by country."
      },
      {
        "q": "What if the end date is before the start date?",
        "a": "The gap is shown as a positive length with a note that the end date is earlier, so you can swap them if needed."
      },
      {
        "q": "Does it count both the first and last day?",
        "a": "Total days is the standard difference (end minus start). Working days include both endpoints, and the page labels it clearly."
      }
    ],
    "related": [
      "/calculators/",
      "/age-calculator/",
      "/time-calculator/",
      "/percentage-calculator/"
    ],
    "limit": "Public holidays are not removed from working days; they differ by country.",
    "comparison": "Choose ToolsCresta for calendar days plus working days in one free page. Choose your HR or court calendar when official holidays decide the count."
  },
  {
    "id": "time-calculator",
    "name": "Time Calculator",
    "title": "Time Calculator Online Free — Add & Subtract Time | ToolsCresta",
    "meta": "Add, subtract and calculate time duration free online. Hours, minutes and seconds, plus start-to-end difference.",
    "intro": "Add and subtract time free without converting to decimals in your head: enter two durations in hours, minutes and seconds and get the total or difference, or enter a start and end clock time to find how long a shift, class or journey lasts — including overnight spans that cross midnight. Results show hours, minutes and seconds plus total minutes and seconds.",
    "formula": "Convert everything to seconds, add or subtract, then convert back to hours : minutes : seconds.",
    "example": "2 hours 45 minutes + 1 hour 30 minutes = 4 hours 15 minutes. From 9:00 AM to 5:30 PM is 8 hours 30 minutes.",
    "quick": "Adding time means converting to minutes or seconds first: 2 hr 45 min plus 1 hr 30 min equals 4 hr 15 min. This free time calculator adds, subtracts and finds durations between clock times instantly.",
    "steps": [
      "Choose add/subtract durations, or start-to-end difference.",
      "Enter hours, minutes and seconds, or the two clock times.",
      "Read the total in hours, minutes and seconds.",
      "Check total minutes and seconds under the result."
    ],
    "uses": [
      "Add up work hours, study sessions and workout sets.",
      "Find shift length from start and end times.",
      "Total video, audio or travel durations."
    ],
    "faqs": [
      {
        "q": "How do I add hours and minutes?",
        "a": "Add minutes first and carry every 60 into an hour: 2:45 + 1:30 = 3:75, and 75 minutes is 1 hour 15, so the total is 4:15."
      },
      {
        "q": "How do I find the difference between two times?",
        "a": "Use the start/end mode. 9:00 AM to 5:30 PM is 8 hours 30 minutes."
      },
      {
        "q": "What about overnight times, like 10 PM to 6 AM?",
        "a": "The calculator treats an end earlier than the start as the next day and labels it, giving 8 hours."
      },
      {
        "q": "Can I enter more than 60 minutes?",
        "a": "Yes. Minutes and seconds above 59 are carried into hours automatically."
      }
    ],
    "related": [
      "/calculators/",
      "/date-difference-calculator/",
      "/age-calculator/",
      "/average-calculator/"
    ],
    "limit": "Clock difference assumes the end is the same day, or the next day when it is earlier than the start.",
    "comparison": "Choose ToolsCresta for duration maths and shift length in one free page. Choose a timesheet system for payroll records."
  },
  {
    "id": "unit-converter",
    "name": "Unit Converter",
    "title": "Unit Converter Online Free — Length, Weight, Temperature | ToolsCresta",
    "meta": "Convert length, weight, temperature, area, volume, speed and data units free instantly, with the factor shown.",
    "intro": "Convert units free across seven categories: length, weight, temperature, area, volume, speed and data. Pick a category, type a value, choose from and to units, and swap direction with one tap. The conversion factor is shown with the answer, so you can see that 1 foot is exactly 30.48 cm instead of trusting a mystery number. No currency conversion — live exchange rates change and a stale rate can cost real money.",
    "formula": "Each unit has a fixed factor to its base unit (for example 1 foot = 0.3048 metres). Temperature uses a formula: Fahrenheit = Celsius × 9 ÷ 5 + 32.",
    "example": "5 feet = 5 × 30.48 = 152.4 cm. 100 kg = 220.46 pounds. 37 °C = 37 × 9 ÷ 5 + 32 = 98.6 °F.",
    "quick": "5 feet is 152.4 centimetres, 100 kilograms is 220.46 pounds, and 37 °C is 98.6 °F. This free unit converter covers length, weight, temperature, area, volume, speed and data with the factor shown for every answer.",
    "steps": [
      "Pick a category such as length or weight.",
      "Type the value and choose the from unit.",
      "Choose the to unit, or tap swap to reverse.",
      "Read the converted value and its factor."
    ],
    "uses": [
      "Convert height and weight between metric and imperial.",
      "Check file sizes between KB, MB and GB.",
      "Convert cooking, travel and sports measurements."
    ],
    "faqs": [
      {
        "q": "How many centimetres are in 1 foot?",
        "a": "Exactly 30.48 cm. So 5 feet is 152.4 cm."
      },
      {
        "q": "How do I convert Celsius to Fahrenheit?",
        "a": "Multiply by 9, divide by 5, then add 32. 37 °C becomes 98.6 °F."
      },
      {
        "q": "Is 1 GB equal to 1000 MB or 1024 MB?",
        "a": "Both exist: GB uses 1000 (storage makers), GiB uses 1024 (many operating systems). This converter offers both and labels them."
      },
      {
        "q": "Why is there no currency converter?",
        "a": "Exchange rates move constantly and need a reliable live feed. A wrong rate can cost you money, so ToolsCresta does not guess."
      }
    ],
    "related": [
      "/calculators/",
      "/bmi-calculator/",
      "/percentage-calculator/",
      "/scientific-calculator/"
    ],
    "limit": "No currency conversion: live exchange rates are not guessed.",
    "comparison": "Choose ToolsCresta for seven unit categories with factors shown, free. Choose your bank or a live rate source for currency, which this tool deliberately does not fake."
  },
  {
    "id": "scientific-calculator",
    "name": "Scientific Calculator",
    "title": "Scientific Calculator Online Free — Sin Cos Log & More | ToolsCresta",
    "meta": "Free online scientific calculator with trigonometry, logarithms, powers, roots and factorial. Degree and radian modes.",
    "intro": "Use a full scientific calculator free in your browser: sin, cos and tan in degree or radian mode, inverse trig, log base 10, natural log, square root, powers, pi, e, factorial, percent and brackets. Tap the buttons or type the expression with your keyboard; every calculation joins a short history list on the page. Expressions are read by a safe parser built for this page — never by eval — so typed input cannot run code.",
    "formula": "Standard order of operations: brackets first, then powers and factorials, then multiply/divide, then add/subtract. Trig uses the selected degree or radian mode.",
    "example": "sin(30°) = 0.5. Square root of 144 = 12. 2^10 = 1024.",
    "quick": "sin(30°) equals 0.5, the square root of 144 is 12, and 2^10 is 1024. This free scientific calculator handles trig, logs, powers and factorials in degree or radian mode, with a history list and no sign-up.",
    "steps": [
      "Choose degree or radian mode for trig.",
      "Tap buttons or type an expression like sin(30) or 2^10.",
      "Press = or Enter to calculate.",
      "Reuse earlier answers from the history list."
    ],
    "uses": [
      "School, college and university maths homework.",
      "Engineering and physics calculations on any device.",
      "Quick trig, log and power checks without an app."
    ],
    "faqs": [
      {
        "q": "What is the difference between degree and radian mode?",
        "a": "A full circle is 360 degrees or 2π radians. sin(30) is 0.5 in degree mode but about −0.988 in radian mode, so match the mode to your question."
      },
      {
        "q": "How does log work here?",
        "a": "log is base 10, so log(1000) = 3. ln is the natural logarithm, so ln(e) = 1."
      },
      {
        "q": "Can I type with my keyboard?",
        "a": "Yes. Type the expression and press Enter. Functions need brackets, for example sqrt(144)."
      },
      {
        "q": "Is my expression sent anywhere?",
        "a": "No. A safe parser on this page evaluates it in your browser; eval is never used."
      }
    ],
    "related": [
      "/calculators/",
      "/fraction-calculator/",
      "/average-calculator/",
      "/unit-converter/"
    ],
    "limit": "Factorial accepts whole numbers from 0 to 170; results beyond JavaScript number range are reported, not faked.",
    "comparison": "Choose ToolsCresta for a free scientific calculator with history and both angle modes. Choose a graphing calculator or CAS when you need plots or symbolic algebra."
  },
  {
    "id": "fraction-calculator",
    "name": "Fraction Calculator",
    "title": "Fraction Calculator Online Free — Add Subtract Multiply Divide | ToolsCresta",
    "meta": "Calculate fractions with a step-by-step solution free. Add, subtract, multiply, divide and simplify fractions instantly.",
    "intro": "Calculate fractions free with the working shown: add, subtract, multiply or divide two fractions — mixed numbers like 1 1/2 included — and get the answer simplified to its smallest form, as a mixed number, and as a decimal. The step-by-step lines show the common-denominator maths, so students can learn the method instead of only copying the answer.",
    "formula": "Add/subtract over a common denominator, multiply straight across, divide by flipping the second fraction, then simplify by the greatest common divisor (GCD).",
    "example": "1/2 + 1/3 = 3/6 + 2/6 = 5/6 ≈ 0.833. 3/4 × 2/5 = 6/20 = 3/10.",
    "quick": "1/2 + 1/3 equals 5/6 because both fractions are rewritten over denominator 6. This free fraction calculator shows every step, simplifies with the GCD, and gives the decimal and mixed-number forms.",
    "steps": [
      "Enter the first fraction, with a whole part if it is mixed.",
      "Choose +, −, × or ÷.",
      "Enter the second fraction.",
      "Read the simplified answer, decimal and steps."
    ],
    "uses": [
      "School and college fraction homework with working shown.",
      "Recipe and measurement scaling in halves and quarters.",
      "Check simplified answers before submitting work."
    ],
    "faqs": [
      {
        "q": "How do I simplify a fraction?",
        "a": "Divide numerator and denominator by their greatest common divisor. 6/20 divides by 2 to give 3/10."
      },
      {
        "q": "What is a mixed number?",
        "a": "A whole number plus a fraction, like 1 1/2, which equals 3/2. This calculator accepts and returns mixed numbers."
      },
      {
        "q": "How do I divide fractions?",
        "a": "Flip the second fraction and multiply: 1/2 ÷ 1/3 = 1/2 × 3/1 = 3/2."
      },
      {
        "q": "Can the denominator be zero?",
        "a": "No. A fraction with denominator zero is undefined, and the calculator says so instead of showing an error number."
      }
    ],
    "related": [
      "/calculators/",
      "/percentage-calculator/",
      "/average-calculator/",
      "/scientific-calculator/"
    ],
    "limit": "Denominators cannot be zero; answers are always fully simplified.",
    "comparison": "Choose ToolsCresta for fraction answers with steps a student can learn from. Choose a textbook or teacher when the question is about method marks, not just the result."
  },
  {
    "id": "average-calculator",
    "name": "Average Calculator",
    "title": "Average Calculator Online Free — Mean Median Mode | ToolsCresta",
    "meta": "Calculate average, mean, median and mode of any numbers free instantly. Paste a list separated by commas, spaces or lines.",
    "intro": "Calculate the average of any list of numbers free: paste values separated by commas, spaces or new lines and get the mean in large type, plus median, mode, sum, count, smallest and largest. Seeing mean and median together tells you whether one extreme value is dragging the average — the difference between a fair “typical” mark and a misleading one.",
    "formula": "Mean = Sum of numbers ÷ Count of numbers. Median is the middle value after sorting; mode is the most repeated value.",
    "example": "Numbers 10, 20, 30, 40: sum = 100, count = 4, mean = 25. Median = (20 + 30) ÷ 2 = 25.",
    "quick": "The average of 10, 20, 30 and 40 is 25 — sum 100 divided by count 4 — and the median is also 25. This free average calculator also gives mode, sum, min and max for any pasted list.",
    "steps": [
      "Paste or type your numbers, separated by commas, spaces or lines.",
      "Read the mean in large type.",
      "Check median, mode, sum, count, min and max.",
      "Edit the list and watch every figure update live."
    ],
    "uses": [
      "Average marks across subjects or tests.",
      "Typical price, score or measurement from a list.",
      "Spot outliers by comparing mean with median."
    ],
    "faqs": [
      {
        "q": "What is the difference between mean and median?",
        "a": "Mean adds everything and divides by the count, so extremes pull it. Median is the middle value and resists outliers. Both are shown here."
      },
      {
        "q": "How do I calculate average marks?",
        "a": "Add all subject marks and divide by the number of subjects. Paste the marks list and the mean appears instantly."
      },
      {
        "q": "What if there is no mode?",
        "a": "If no number repeats, there is no mode and the calculator says so plainly."
      },
      {
        "q": "Can I paste numbers from a spreadsheet?",
        "a": "Yes. Commas, spaces, tabs and new lines all work as separators."
      }
    ],
    "related": [
      "/calculators/",
      "/percentage-calculator/",
      "/gpa-calculator/",
      "/word-counter/"
    ],
    "limit": "Non-numeric words in the list are ignored; check the count matches your list.",
    "comparison": "Choose ToolsCresta for mean, median and mode together, free. Choose a spreadsheet when the data needs sorting, filtering or charts."
  },
  {
    "id": "interest-calculator",
    "name": "Interest Calculator",
    "title": "Interest Calculator Online Free — Simple & Compound Interest | ToolsCresta",
    "meta": "Calculate simple and compound interest free with a year-by-year breakdown. Annual, monthly and daily compounding.",
    "intro": "Calculate simple and compound interest free from principal, annual rate and years. Simple interest grows in a straight line; compound interest earns interest on interest, and the year-by-year table shows the gap widening. Choose yearly, half-yearly, quarterly, monthly or daily compounding to match how a bank or investment actually credits interest.",
    "formula": "Simple Interest = P × R × T ÷ 100. Compound Amount = P × (1 + R ÷ (100 × n))^(n × T), where n is how many times a year interest is added.",
    "example": "Simple: 100,000 at 10% for 2 years earns 100,000 × 10 × 2 ÷ 100 = 20,000, total 120,000. Compound yearly: 100,000 × 1.10² = 121,000, interest 21,000.",
    "quick": "Simple interest on 100,000 at 10% for 2 years is 20,000, while yearly compounding gives 21,000 because the second year earns interest on the first year’s interest. This free interest calculator shows both with a year-by-year breakdown.",
    "steps": [
      "Choose simple or compound interest.",
      "Enter principal, annual rate and years.",
      "For compound, pick how often interest is added.",
      "Read interest earned, total amount and the yearly table."
    ],
    "uses": [
      "Compare savings and fixed-deposit offers.",
      "See why compounding frequency matters over years.",
      "Estimate investment growth before committing money."
    ],
    "faqs": [
      {
        "q": "What is the difference between simple and compound interest?",
        "a": "Simple interest is charged only on the original principal. Compound interest also earns on past interest, so it grows faster over time."
      },
      {
        "q": "Why does compound interest give more?",
        "a": "Each period’s interest joins the principal, so the next period earns interest on a bigger amount — 21,000 instead of 20,000 in the example above."
      },
      {
        "q": "Does more frequent compounding help much?",
        "a": "Monthly beats yearly slightly at the same rate, and daily beats monthly by a little less again. The rate and years matter far more."
      },
      {
        "q": "Are taxes and bank charges included?",
        "a": "No. Estimate only — bank terms, taxes and charges can differ and reduce the real return."
      }
    ],
    "related": [
      "/calculators/",
      "/emi-calculator/",
      "/percentage-calculator/",
      "/discount-calculator/"
    ],
    "limit": "Estimate only — taxes, fees and exact bank terms can differ.",
    "comparison": "Choose ToolsCresta to compare simple versus compound growth year by year, free. Choose your bank’s official rate sheet for guaranteed returns."
  },
  {
    "id": "password-generator",
    "name": "Password Generator",
    "title": "Strong Password Generator Online Free — Secure & Private | ToolsCresta",
    "meta": "Generate strong random passwords in your browser with crypto-grade randomness. Nothing is sent or stored. Free, no sign-up.",
    "intro": "Generate a strong random password free, entirely in your browser. Choose length from 8 to 64, switch uppercase, lowercase, numbers and symbols on or off, and exclude look-alike characters (0/O, 1/l) when a password must be typed by hand. Randomness comes from crypto.getRandomValues — the browser’s cryptographic source, never Math.random — and five fresh passwords are generated at once, each with its own copy button and a strength meter based on real entropy.",
    "formula": "Strength is estimated as entropy bits = length × log2(character pool size). Longer passwords and larger pools both raise the bits; around 80+ bits is very hard to brute-force.",
    "example": "A 16-character password using all four character types draws from a pool of about 90 characters: 16 × log2(90) ≈ 104 bits of entropy — rated Excellent on this page.",
    "quick": "This password generator creates strong random passwords in your browser using crypto.getRandomValues, with length 8–64 and uppercase, lowercase, number and symbol toggles. Passwords are never sent or stored, and five options are generated at once with copy buttons.",
    "steps": [
      "Set the length with the slider, 8 to 64 characters.",
      "Switch character types on or off, and exclude look-alikes if needed.",
      "Generate five passwords and check the strength meter.",
      "Copy one straight into your account signup or password manager."
    ],
    "uses": [
      "New account passwords that are long and unique.",
      "Wi-Fi, router and admin passwords.",
      "Replace reused weak passwords one account at a time."
    ],
    "faqs": [
      {
        "q": "Are generated passwords stored?",
        "a": "No. Passwords are created in your browser, never sent to a server, never saved, and a page refresh removes them."
      },
      {
        "q": "How long should a password be?",
        "a": "At least 12–16 characters for important accounts, longer when the site allows. Length beats clever substitutions."
      },
      {
        "q": "Is this truly random?",
        "a": "Yes. It uses crypto.getRandomValues with rejection sampling for unbiased picks, and guarantees at least one character from each type you select. Math.random is never used."
      },
      {
        "q": "What does the strength meter mean?",
        "a": "It estimates entropy bits from length and pool size. It is a guide, not a guarantee — no password is “100% unhackable”, and reuse is still the biggest risk."
      }
    ],
    "related": [
      "/calculators/",
      "/protect-pdf/",
      "/unlock-pdf/",
      "/word-counter/"
    ],
    "limit": "No password is unhackable; use a unique password per account and enable two-factor authentication where offered.",
    "comparison": "Choose ToolsCresta for crypto-random passwords generated on-device with nothing stored. Choose a password manager to store them safely afterwards, which this page deliberately does not do."
  },
  {
    "id": "word-counter",
    "name": "Word Counter",
    "title": "Word Counter Online Free — Count Words & Characters | ToolsCresta",
    "meta": "Count words, characters, sentences, paragraphs and reading time instantly. Free online word counter, no sign-up, text stays private.",
    "intro": "Count words and characters free as you type or paste: words, characters with and without spaces, sentences, paragraphs, lines, average word length, reading time at about 200 words per minute and speaking time at about 130. A keyword-density list shows your most repeated words with percentages, handy for essays, assignments, blog posts and captions with strict limits. Your text never leaves the browser.",
    "formula": "Words are counted as letter/number groups (apostrophes and hyphens inside a word stay joined). Reading time ≈ words ÷ 200 per minute; speaking time ≈ words ÷ 130 per minute.",
    "example": "A 1,000-word essay takes about 5 minutes to read silently (1,000 ÷ 200) and about 7 minutes 42 seconds to speak aloud (1,000 ÷ 130).",
    "quick": "Paste text to count words, characters with and without spaces, sentences, paragraphs, reading time and speaking time instantly. This free word counter updates live, shows keyword density, and never sends your text anywhere.",
    "steps": [
      "Type or paste your text into the box.",
      "Watch word, character and sentence counts update live.",
      "Check reading and speaking time for presentations.",
      "Review keyword density, then copy the summary or clear the text."
    ],
    "uses": [
      "Essay and assignment word limits for students.",
      "Blog posts, captions and ad copy length checks.",
      "Speech and presentation timing before you present."
    ],
    "faqs": [
      {
        "q": "How many words is a 5-minute speech?",
        "a": "At about 130 words per minute speaking speed, 5 minutes is roughly 650 words. The speaking-time figure above uses the same rate."
      },
      {
        "q": "Does it count characters with spaces?",
        "a": "Both ways: characters with spaces and characters without spaces are shown side by side, because limits differ by platform."
      },
      {
        "q": "Is my text saved or sent anywhere?",
        "a": "No. Counting happens in your browser; text is not uploaded, stored or analysed on a server."
      },
      {
        "q": "Does it work for Urdu and Roman Urdu text?",
        "a": "Yes. Word detection is Unicode-aware, so Urdu script and Roman Urdu both count correctly."
      }
    ],
    "related": [
      "/calculators/",
      "/average-calculator/",
      "/percentage-calculator/",
      "/password-generator/"
    ],
    "limit": "Reading and speaking times are estimates; real pace varies by person and text difficulty.",
    "comparison": "Choose ToolsCresta for live counts plus reading/speaking time and keyword density, privately in your browser. Choose a grammar checker when you need corrections, which counting alone cannot give."
  }
];

const routeOf = tool => '/' + tool.id + '/';
export const phase1Routes = PHASE1_TOOLS.map(tool => [
  routeOf(tool), tool.title, tool.meta, tool.quick, tool.title.split(' | ')[0],
]);
export const phase1RouteCopy = Object.fromEntries(PHASE1_TOOLS.map(tool => [routeOf(tool), {
  intro: tool.intro,
  steps: tool.steps,
  uses: tool.uses,
  detailsHeading: 'Formula and worked example',
  details: ['Formula: ' + tool.formula, 'Worked example: ' + tool.example, 'Honest limit: ' + tool.limit],
}]));
export const phase1Faqs = Object.fromEntries(PHASE1_TOOLS.map(tool => [routeOf(tool), tool.faqs]));
export const phase1Guidance = Object.fromEntries(PHASE1_TOOLS.map(tool => [routeOf(tool), [
  tool.steps[0] + ' ' + tool.steps[1],
  tool.example + ' ' + tool.limit,
]]));
export const phase1Related = Object.fromEntries(PHASE1_TOOLS.map(tool => [routeOf(tool), tool.related]));
export const phase1Aeo = Object.fromEntries(PHASE1_TOOLS.map(tool => [routeOf(tool), {
  applicationCategory: tool.id === 'password-generator' ? 'SecurityApplication' : 'UtilityApplication',
  quickAnswer: tool.quick,
  facts: [
    ['Price', 'Free'],
    ['Sign up', 'Not required'],
    ['Privacy', tool.id === 'password-generator'
      ? 'Passwords are generated in your browser with crypto.getRandomValues and are never sent or stored'
      : tool.id === 'word-counter'
        ? 'Your text is counted in your browser and is never sent or stored'
        : 'Numbers you type are calculated in your browser and are never sent or stored'],
    ['Formula', tool.formula],
    ['Worked example', tool.example],
    ['Limit', tool.limit],
  ],
}]));
export const phase1Comparison = Object.fromEntries(PHASE1_TOOLS.map(tool => [routeOf(tool), tool.comparison]));
export const phase1ToolOrder = PHASE1_TOOLS.map(tool => [routeOf(tool), tool.title.split(' | ')[0]]);
export const phase1LlmsLines = PHASE1_TOOLS.map(tool =>
  '- [' + tool.name + '](https://toolscresta.com/' + tool.id + '/): ' + tool.quick);

