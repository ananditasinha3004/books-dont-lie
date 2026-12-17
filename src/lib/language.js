import { assessments } from "../data/scenario.js";
// Keep the generated answer order and account names identical across languages.
const questions = {
  pre: [
    [
      "मालिक ने अपने पैसे व्यवसाय में लगाए। क्या बदलेगा?",
      "Owner ne savings business mein lagayi. Kya badlega?",
    ],
    [
      "काम पूरा हुआ, भुगतान अगले महीने होगा। कौन सी संपत्ति बढ़ेगी?",
      "Kaam deliver hua, payment next month hai. Kaunsa asset badhega?",
    ],
    [
      "पुराना बिल वसूलने पर लाभ पर क्या असर होगा?",
      "Purana invoice collect karne se profit par kya asar hoga?",
    ],
    [
      "पूरे हुए ऑर्डर की सामग्री की लागत किस खाते में जाएगी?",
      "Delivered order ke material ka cost kis account mein jayega?",
    ],
    [
      "क्या लाभ कमाने वाली कंपनी के पास कल के बिलों के लिए नकदी कम पड़ सकती है?",
      "Kya profitable company ke paas kal ke bills ke liye cash kam ho sakta hai?",
    ],
  ],
  post: [
    [
      "मशीन कुछ नकद और कुछ ऋण से खरीदी। क्या बदला?",
      "Machine kuch cash aur kuch loan se khareedi. Kya badla?",
    ],
    [
      "ग्राहक ने माल लिया लेकिन भुगतान बाकी है। बकाया किस खाते में आएगा?",
      "Delivery ho gayi, payment baaki hai. Kaunsa account use karoge?",
    ],
    [
      "पहले से दर्ज ग्राहक का बकाया मिलने पर क्या होगा?",
      "Purane receivable ki payment aane par kya hoga?",
    ],
    [
      "बिके माल की लागत कैसे दर्ज करेंगे?",
      "Sold inventory ka cost kaise record karoge?",
    ],
    [
      "लाभ के बावजूद कल के बिल चुकाने में दिक्कत क्यों हो सकती है?",
      "Profit ke baad bhi kal ke bills pay karna mushkil kyun hai?",
    ],
  ],
};
const choices = {
  "pre-equation": [
    [
      "केवल नकदी बढ़ेगी",
      "संपत्ति और मालिक की पूँजी बढ़ेंगी",
      "आय और लाभ बढ़ेंगे",
      "देनदारियाँ घटेंगी",
    ],
    [
      "Sirf cash badhega",
      "Assets aur equity badhenge",
      "Revenue aur profit badhenge",
      "Liabilities ghatengi",
    ],
  ],
  "pre-collection": [
    ["बढ़ेगा", "घटेगा", "नहीं बदलेगा", "नकदी के बराबर होगा"],
    ["Badhega", "Ghatega", "Same rahega", "Cash ke barabar hoga"],
  ],
  "pre-liquidity": [
    [
      "हाँ, पैसा कहीं और फँसा हो सकता है",
      "नहीं, लाभ हमेशा नकदी के बराबर है",
      "केवल जब बिक्री शून्य हो",
      "केवल जब संपत्ति न हो",
    ],
    [
      "Haan, cash kahin aur phansa ho sakta hai",
      "Nahin, profit hamesha cash ke barabar hai",
      "Sirf zero sales par",
      "Sirf jab assets na hon",
    ],
  ],
  "post-equation": [
    [
      "केवल खर्च बढ़ेंगे",
      "संपत्ति बदलेगी, नकदी घटेगी और देनदारियाँ बढ़ेंगी",
      "आय तुरंत बढ़ेगी",
      "पूरी कीमत से पूँजी घटेगी",
    ],
    [
      "Sirf expenses badhenge",
      "Assets badlenge, cash ghatega aur liabilities badhengi",
      "Revenue turant badhega",
      "Poori price se equity ghategi",
    ],
  ],
  "post-collection": [
    [
      "फिर से आय बढ़ेगी",
      "नकदी बढ़ेगी और ग्राहक का बकाया घटेगा",
      "लाभ और स्टॉक बढ़ेंगे",
      "नकदी घटेगी और आय बढ़ेगी",
    ],
    [
      "Revenue phir badhega",
      "Cash badhega aur receivables ghatenge",
      "Profit aur inventory badhenge",
      "Cash ghatega aur revenue badhega",
    ],
  ],
  "post-liquidity": [
    [
      "लेखांकन समीकरण गलत है",
      "लाभ में उधार की बिक्री भी शामिल हो सकती है",
      "हर लाभकारी कंपनी दिवालिया है",
      "मूल्यह्रास तुरंत चुकाना है",
    ],
    [
      "Accounting equation fail hui",
      "Profit mein unpaid sales bhi ho sakti hain",
      "Har profitable company insolvent hai",
      "Depreciation turant pay karna hai",
    ],
  ],
};
export function lesson(scenario, lang) {
  if (lang === "en") return scenario;
  const index = lang === "hi" ? 0 : 1;
  const localized = {};
  for (const kind of ["pre", "post"])
    localized[kind] = scenario.assessments[kind].map((q, i) => ({
      ...q,
      prompt: questions[kind][i][index],
      options: q.options.map(
        (o) =>
          choices[q.id]?.[index][assessments[kind][i].options.indexOf(o)] ?? o,
      ),
    }));
  return { ...scenario, assessments: localized };
}
export const hints = {
  founding: [
    "मालिक का योगदान और बैंक का ऋण अलग रखें।",
    "Owner ka contribution aur bank loan alag rakho.",
  ],
  printer: [
    "मशीन की पूरी कीमत और भुगतान के सभी स्रोत लिखें।",
    "Machine ki poori price aur saare funding sources likho.",
  ],
  inventory: [
    "स्टॉक की पूरी लागत और शेष बकाया अलग करें।",
    "Stock ki poori cost aur unpaid amount alag karo.",
  ],
  "credit-sale": [
    "कुल बिक्री से मिली या समायोजित राशि घटाएँ।",
    "Sales se cash aur adjustments ghatao.",
  ],
  cogs: [
    "स्टॉक से निकली पूरी लागत को सही खर्चों में बाँटें।",
    "Stock ki total cost ko sahi expenses mein baanto.",
  ],
  rent: [
    "इस महीने का खर्च और अग्रिम किराया अलग रखें।",
    "Current rent aur advance alag rakho.",
  ],
  depreciation: [
    "घटने योग्य लागत का इस महीने का हिस्सा निकालें। नकदी नहीं बदलेगी।",
    "Depreciable cost ka is month ka hissa nikalo. Cash same rahega.",
  ],
  "cash-crisis": [
    "वसूली तक दोनों पक्षों से समय माँगने पर क्या होगा?",
    "Collection tak dono creditors se time lene par kya hoga?",
  ],
  collection: [
    "पूरे बकाये की तुलना बैंक में जमा राशि से करें।",
    "Poora invoice aur net deposit compare karo.",
  ],
};
