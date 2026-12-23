// Deterministic, safe, multilingual basic-agriculture guidance. Prevents useless
// "no matching record" answers for obvious crop questions when semantic/lexical KB
// and Ollama are all unavailable. General guidance only — clearly not expert advice.

const { localizeCrop } = require("./entityLabelService");

const CAUTION = {
  en: "This is general guidance, not expert-reviewed advice. Please verify with a local agriculture expert or KVK.",
  hi: "यह सामान्य जानकारी है, विशेषज्ञ-समीक्षित सलाह नहीं। कृपया स्थानीय कृषि विशेषज्ञ या KVK से पुष्टि करें।",
  hinglish: "Yeh general guidance hai, expert-reviewed advice nahi. Local agriculture expert ya KVK se verify karein."
};

// topic key -> { en, hi, hinglish } template functions of (crop display name)
const TEMPLATES = {
  cultivation: {
    en: (c) => `${c} generally grows best in well-drained soil with good sunlight and regular irrigation. Use healthy seedlings, avoid waterlogging, remove weeds, give balanced nutrients, and watch for pests and yellowing leaves.`,
    hi: (c) => `${c} सामान्यतः अच्छी जल-निकासी वाली मिट्टी, पर्याप्त धूप और नियमित सिंचाई में अच्छा बढ़ता है। स्वस्थ पौधे लगाएँ, खेत में पानी जमा न होने दें, खरपतवार हटाएँ, संतुलित पोषक तत्व दें और पत्तों के पीलेपन या कीटों की निगरानी करें।`,
    hinglish: (c) => `${c} usually well-drained mitti, achhi dhoop aur regular sinchai mein achha grow karta hai. Healthy seedlings lagayein, paani jama na hone dein, weeds hataayein, balanced nutrients dein aur yellow leaves/pests check karte rahein.`
  },
  yellow_leaves: {
    en: (c) => `Yellowing leaves in ${c} can come from over- or under-watering, nitrogen deficiency, or early pest/disease pressure. Check soil moisture, avoid waterlogging, consider a balanced nutrient top-up, and inspect the underside of leaves for pests.`,
    hi: (c) => `${c} में पत्तों का पीला होना अधिक/कम पानी, नाइट्रोजन की कमी, या शुरुआती कीट/रोग के कारण हो सकता है। मिट्टी की नमी जाँचें, पानी जमा न होने दें, संतुलित पोषक तत्व दें और पत्तों के नीचे कीटों की जाँच करें।`,
    hinglish: (c) => `${c} mein patte peele hona zyada/kam paani, nitrogen ki kami, ya early pest/disease se ho sakta hai. Soil moisture check karein, paani jama na hone dein, balanced nutrients dein aur patton ke neeche pests dekhein.`
  },
  irrigation: {
    en: (c) => `Irrigate ${c} based on soil moisture rather than a fixed schedule — keep soil moist but not waterlogged. Early morning or evening watering reduces stress.`,
    hi: (c) => `${c} की सिंचाई तय समय के बजाय मिट्टी की नमी के अनुसार करें — मिट्टी नम रखें पर पानी जमा न होने दें। सुबह या शाम सिंचाई बेहतर है।`,
    hinglish: (c) => `${c} ki sinchai fixed schedule ke bajaye soil moisture ke hisaab se karein — mitti nam rakhein par paani jama na ho. Subah ya shaam paani dena better hai.`
  },
  pest: {
    en: (c) => `For pests in ${c}, first identify the pest, remove badly affected parts, and prefer integrated pest management. For severe infestation, consult a local agriculture officer for a recommended, approved treatment.`,
    hi: (c) => `${c} में कीटों के लिए पहले कीट की पहचान करें, अधिक प्रभावित भाग हटाएँ और एकीकृत कीट प्रबंधन अपनाएँ। गंभीर प्रकोप पर अनुशंसित उपचार के लिए स्थानीय कृषि अधिकारी से सलाह लें।`,
    hinglish: (c) => `${c} mein pests ke liye pehle pest identify karein, zyada affected parts hataayein aur IPM prefer karein. Severe infestation par approved treatment ke liye local agriculture officer se poochein.`
  },
  disease: {
    en: (c) => `Possible disease in ${c} should be confirmed before treatment. Remove and destroy infected parts, improve drainage and airflow, and consult a local expert for an approved, crop-safe remedy.`,
    hi: (c) => `${c} में संभावित रोग की पुष्टि उपचार से पहले करें। संक्रमित भाग हटाकर नष्ट करें, जल-निकासी और हवा का प्रवाह सुधारें, और अनुशंसित उपाय के लिए स्थानीय विशेषज्ञ से सलाह लें।`,
    hinglish: (c) => `${c} mein possible disease ko treatment se pehle confirm karein. Infected parts hata kar destroy karein, drainage/airflow improve karein, aur approved remedy ke liye local expert se poochein.`
  },
  fertilizer: {
    en: (c) => `Base fertilizer for ${c} on a soil test where possible. Use balanced nutrients and split applications; avoid over-application. Exact doses should follow a reviewed local recommendation.`,
    hi: (c) => `${c} के लिए उर्वरक यथासंभव मिट्टी परीक्षण के आधार पर दें। संतुलित पोषक तत्व और विभाजित मात्रा में दें; अधिक न डालें। सटीक मात्रा स्थानीय अनुशंसा के अनुसार ही दें।`,
    hinglish: (c) => `${c} ke liye fertilizer ho sake to soil test ke hisaab se dein. Balanced nutrients aur split doses mein dein; zyada na dalein. Exact dose reviewed local recommendation ke hisaab se.`
  },
  sowing: {
    en: (c) => `Sow ${c} in the right season with healthy seed, proper spacing, and well-prepared, weed-free soil. Ensure adequate moisture at sowing for good germination.`,
    hi: (c) => `${c} की बुवाई सही मौसम में स्वस्थ बीज, उचित दूरी और अच्छी तरह तैयार, खरपतवार-रहित मिट्टी में करें। अंकुरण के लिए बुवाई के समय पर्याप्त नमी रखें।`,
    hinglish: (c) => `${c} ki sowing sahi season mein healthy seed, proper spacing aur well-prepared weed-free mitti mein karein. Germination ke liye sowing par enough moisture rakhein.`
  },
  leaf_curl: {
    en: (c) => `Leaf curling in ${c} can come from sap-sucking pests (aphids, whitefly), water stress, or a viral infection spread by insects. Check the underside of curled leaves for tiny insects, avoid water stress, and remove badly affected plants if a virus is suspected.`,
    hi: (c) => `${c} में पत्तों का मुड़ना रस चूसने वाले कीटों (एफिड, सफेद मक्खी), पानी की कमी/अधिकता, या कीटों से फैलने वाले विषाणु रोग से हो सकता है। मुड़े पत्तों के नीचे छोटे कीट जांचें, पानी का तनाव न होने दें, और विषाणु का शक हो तो बुरी तरह प्रभावित पौधे हटा दें।`,
    hinglish: (c) => `${c} mein patte mudna sap-sucking pests (aphid, safed makkhi), paani ka stress, ya insects se failne wale virus se ho sakta hai. Mude patton ke neeche chhote keede check karein, paani ka stress na hone dein, aur virus ka shak ho to zyada affected paudhe hata dein.`
  },
  wilting: {
    en: (c) => `Wilting in ${c} usually means the roots cannot take up enough water — from dry soil, waterlogged/rotting roots, or root/stem disease. Check soil moisture first; if soil is wet and roots look dark or mushy, improve drainage and avoid further watering until it recovers.`,
    hi: (c) => `${c} में मुरझाना अक्सर इसका संकेत है कि जड़ें पर्याप्त पानी नहीं ले पा रहीं — सूखी मिट्टी, जलभराव/सड़ी जड़ें, या जड़/तने के रोग से। पहले मिट्टी की नमी जांचें; अगर मिट्टी गीली है और जड़ें काली/गली हुई दिखें तो जल-निकासी सुधारें और तब तक पानी न दें।`,
    hinglish: (c) => `${c} mein murjhana aksar iska sanket hai ki jadein paani nahi le pa rahi — sookhi mitti, waterlogging/sadi jadein, ya jad/tane ki disease se. Pehle soil moisture check karein; agar mitti geeli hai aur jadein kaali/gali dikhein to drainage improve karein aur tab tak paani na dein.`
  },
  waterlogging: {
    en: (c) => `Waterlogging in ${c} starves the roots of oxygen and encourages root rot. Improve field drainage, make channels to remove standing water quickly, avoid irrigating again until the soil surface dries, and raise beds in low-lying plots next season.`,
    hi: (c) => `${c} में जलभराव जड़ों तक ऑक्सीजन पहुंचने से रोकता है और जड़ सड़न बढ़ाता है। खेत की जल-निकासी सुधारें, खड़े पानी को जल्दी निकालने के लिए नाली बनाएं, मिट्टी की ऊपरी सतह सूखने तक दोबारा सिंचाई न करें, और अगले सीजन नीची जगह पर मेड़ ऊंची बनाएं।`,
    hinglish: (c) => `${c} mein waterlogging jadon tak oxygen jaane se rokta hai aur root rot badhata hai. Khet ki drainage improve karein, khada paani jaldi nikalne ke liye nali banayein, mitti ki upar layer sookhne tak dobara sinchai na karein, aur agle season neechi jagah par bed unchi banayein.`
  },
  fungal_spots: {
    en: (c) => `Leaf spots on ${c} are often fungal, and spread faster in humid, crowded, poorly-ventilated fields. Remove and destroy affected leaves, avoid overhead watering late in the day, improve spacing/airflow, and consult a local expert for an approved fungicide if it keeps spreading.`,
    hi: (c) => `${c} में पत्तों पर धब्बे अक्सर फफूंद (fungal) से होते हैं और नमी वाले, घने, कम हवादार खेत में तेज़ी से फैलते हैं। प्रभावित पत्ते हटाकर नष्ट करें, शाम को ऊपर से पानी देने से बचें, दूरी/हवा का प्रवाह सुधारें, और फैलते रहने पर स्थानीय विशेषज्ञ से अनुशंसित फफूंदनाशक के लिए सलाह लें।`,
    hinglish: (c) => `${c} mein patton par dhabbe aksar fungal hote hain aur humid, ghane, kam hawa wale khet mein tezi se failte hain. Affected patte hata kar destroy karein, shaam ko upar se paani dene se bachein, spacing/airflow improve karein, aur failte rehne par local expert se approved fungicide ke liye poochein.`
  },
  powdery_mildew: {
    en: (c) => `A white/grey powdery coating on ${c} leaves is usually powdery mildew, favoured by humid days and dry nights. Improve airflow and spacing, avoid excess nitrogen, remove badly coated leaves, and ask a local agriculture officer about an approved treatment if it spreads.`,
    hi: (c) => `${c} की पत्तियों पर सफ़ेद/धूसर पाउडर जैसी परत आमतौर पर पाउडरी मिल्ड्यू होती है, जो नम दिन और सूखी रात में बढ़ती है। हवा का प्रवाह और दूरी सुधारें, अधिक नाइट्रोजन न दें, बुरी तरह प्रभावित पत्ते हटाएं, और फैलने पर स्थानीय कृषि अधिकारी से अनुशंसित उपचार के लिए पूछें।`,
    hinglish: (c) => `${c} ki pattiyon par safed/grey powder jaisi layer aksar powdery mildew hoti hai, jo humid din aur sookhi raat mein badhti hai. Airflow aur spacing improve karein, zyada nitrogen na dein, zyada affected patte hatayein, aur failne par local agriculture officer se approved treatment ke liye poochein.`
  },
  root_rot: {
    en: (c) => `Root rot in ${c} (dark, mushy roots and a wilting plant despite wet soil) usually comes from waterlogging and fungal infection in the soil. Improve drainage immediately, avoid replanting the same spot right away, and remove severely affected plants to stop it spreading.`,
    hi: (c) => `${c} में जड़ सड़न (काली, गली हुई जड़ें और गीली मिट्टी में भी मुरझाया पौधा) आमतौर पर जलभराव और मिट्टी में फफूंद संक्रमण से होती है। तुरंत जल-निकासी सुधारें, उसी जगह दोबारा तुरंत न बोयें, और गंभीर रूप से प्रभावित पौधे हटा दें ताकि यह न फैले।`,
    hinglish: (c) => `${c} mein root rot (kaali, gali jadein aur geeli mitti mein bhi murjhaya paudha) aksar waterlogging aur mitti mein fungal infection se hoti hai. Turant drainage improve karein, usi jagah dobara turant na boyein, aur severely affected paudhe hata dein taaki yeh na faile.`
  },
  germination: {
    en: (c) => `Poor seed germination in ${c} is usually due to old/low-quality seed, sowing too deep, insufficient soil moisture, or very high/low soil temperature. Use fresh, healthy seed, sow at the recommended depth, and keep the seedbed evenly moist until seedlings emerge.`,
    hi: (c) => `${c} में बीज का अच्छी तरह न उगना आमतौर पर पुराने/कम गुणवत्ता वाले बीज, बहुत गहरी बुवाई, मिट्टी में कम नमी, या बहुत ज़्यादा/कम तापमान के कारण होता है। ताज़ा, स्वस्थ बीज इस्तेमाल करें, अनुशंसित गहराई पर बुवाई करें, और अंकुर निकलने तक क्यारी में नमी बनाए रखें।`,
    hinglish: (c) => `${c} mein beej ka achhe se na ugna aksar purane/kam quality beej, bahut gehri sowing, mitti mein kam moisture, ya bahut zyada/kam temperature ki wajah se hota hai. Fresh, healthy beej use karein, recommended depth par boyein, aur seedlings nikalne tak seedbed mein nami banaye rakhein.`
  },
  harvest: {
    en: (c) => `Harvesting ${c} too early or too late both reduce quality and yield. Watch for the crop's own maturity signs (color change, firmness, moisture/drying as relevant) rather than a fixed date, harvest in dry weather where possible, and handle produce gently to avoid damage.`,
    hi: (c) => `${c} की कटाई बहुत जल्दी या बहुत देर से करने पर गुणवत्ता और उपज दोनों घटती है। किसी तय तारीख के बजाय फसल के अपने पकने के संकेत (रंग बदलना, मज़बूती, सूखापन) देखें, हो सके तो सूखे मौसम में कटाई करें, और उपज को संभालकर रखें ताकि नुकसान न हो।`,
    hinglish: (c) => `${c} ki katai bahut jaldi ya bahut der se karne par quality aur yield dono kam hoti hai. Fixed date ke bajaye crop ke apne pakne ke signs (color badalna, firmness, sookhapan) dekhein, ho sake to sookhe mausam mein katai karein, aur produce ko sambhal kar rakhein taaki nuksan na ho.`
  },
  weed_control: {
    en: (c) => `Weeds compete with ${c} for water, nutrients, and light — control them early, within the first few weeks, for the biggest benefit. Hand-weeding or a hoe works well for small plots; keep the field weed-free especially around the crop's root zone.`,
    hi: (c) => `खरपतवार ${c} से पानी, पोषक तत्व और धूप के लिए मुकाबला करते हैं — सबसे ज़्यादा फ़ायदे के लिए शुरुआती कुछ हफ्तों में ही इन्हें हटाएं। छोटे खेत के लिए हाथ से निराई या कुदाल अच्छा काम करती है; खासकर जड़ के आसपास खेत को खरपतवार-मुक्त रखें।`,
    hinglish: (c) => `Kharpatwar ${c} se paani, nutrients aur dhoop ke liye compete karte hain — sabse zyada fayde ke liye shuruaati kuch hafton mein hi inhein hatayein. Chhote khet ke liye haath se nirai ya kudaal achha kaam karti hai; khaaskar jad ke aas-paas khet ko weed-free rakhein.`
  },
  transplant_shock: {
    en: (c) => `${c} seedlings often droop or pause growth for a few days after transplanting — this is normal transplant shock. Transplant in the cool evening, water immediately after, provide some shade for a day or two in harsh sun, and avoid disturbing the roots further.`,
    hi: (c) => `रोपाई के बाद ${c} के पौधे कुछ दिन झुके हुए या रुके हुए दिख सकते हैं — यह सामान्य ट्रांसप्लांट शॉक है। ठंडी शाम को रोपाई करें, रोपाई के तुरंत बाद पानी दें, तेज़ धूप में एक-दो दिन हल्की छाया दें, और जड़ों को फिर से न छेड़ें।`,
    hinglish: (c) => `Ropai ke baad ${c} ke paudhe kuch din jhuke hue ya ruke hue dikh sakte hain — yeh normal transplant shock hai. Thandi shaam ko ropai karein, ropai ke turant baad paani dein, tez dhoop mein ek-do din halki chhaya dein, aur jadon ko phir se na chhedein.`
  },
  flower_drop: {
    en: (c) => `Flower or young fruit drop in ${c} can come from heat/water stress, nutrient imbalance, or poor pollination. Keep watering consistent (not extreme wet-dry swings), avoid heavy nitrogen right at flowering, and check for pollinator activity or very high temperatures around flowering time.`,
    hi: (c) => `${c} में फूल या छोटे फल गिरना गर्मी/पानी के तनाव, पोषक तत्वों के असंतुलन, या ठीक से परागण न होने से हो सकता है। सिंचाई को एक जैसा रखें (बहुत गीला-सूखा न बदलें), फूल आने के समय ज़्यादा नाइट्रोजन न दें, और फूल आने के दौरान परागणकों की गतिविधि या बहुत ज़्यादा तापमान की जांच करें।`,
    hinglish: (c) => `${c} mein phool ya chhote fal girna garmi/paani ke stress, nutrients ke imbalance, ya theek se pollination na hone se ho sakta hai. Sinchai ko ek jaisa rakhein (bahut geela-sookha na badlein), phool aane ke time zyada nitrogen na dein, aur phool aane ke dauran pollinator activity ya bahut zyada temperature check karein.`
  }
};

const TOPIC_KEYWORDS = [
  ["yellow_leaves", /yellow|peele|पीले|पीला/i],
  ["leaf_curl", /curl|curling|mudna|मुड़|घुमाव/i],
  ["wilting", /wilt|murjha|मुरझा/i],
  ["waterlogging", /waterlog|jalbharav|water.?log|जलभराव|खड़ा पानी/i],
  ["powdery_mildew", /powdery|mildew|पाउडरी/i],
  ["root_rot", /root rot|jad sadan|jad सड़न|जड़ सड़न|जड सड़/i],
  ["fungal_spots", /spot|dhabbe|धब्बे|fungal|fungus/i],
  ["germination", /germinat|ankuran|अंकुरण|बीज.*(नहीं|not).*(ug|जम)/i],
  ["harvest", /harvest|katai|कटाई/i],
  ["weed_control", /weed|kharpatwar|खरपतवार|निराई/i],
  ["transplant_shock", /transplant shock|ropai.*shock|रोपाई.*(बाद|शॉक)/i],
  ["flower_drop", /flower drop|phool gir|फूल गिर|fruit drop|fal gir|फल गिर/i],
  ["irrigation", /irrigat|water|sinchai|sichai|paani|पानी|सिंचाई/i],
  ["fertilizer", /fertil|urea|khaad|nutrient|खाद|उर्वरक/i],
  ["pest", /pest|insect|keede|कीट|कीड़े|borer|aphid|whitefly|safed makkhi|सफेद मक्खी/i],
  ["disease", /disease|blight|rog|बीमारी|रोग/i],
  ["sowing", /sow|plant|ugae|ugaye|boya|lagaya|बोया|लगाया|बुवाई/i],
  ["cultivation", /grow|ugana|kheti|cultivat|खेती|उगा/i]
];

function detectTopic(query = "") {
  for (const [topic, re] of TOPIC_KEYWORDS) {
    if (re.test(query)) return topic;
  }
  return "cultivation";
}

function cropDisplay(crop, language) {
  return localizeCrop(crop, language) || crop;
}

// Returns a safe_basic_fallback answer object, or null if no crop to anchor on.
function getBasicFallback({ query = "", language = "en", crop = "" }) {
  if (!crop) return null;
  const lang = TEMPLATES.cultivation[language] ? language : "en";
  let topic = detectTopic(query);
  if (!TEMPLATES[topic]) topic = "cultivation";
  const display = cropDisplay(crop, lang);
  const mainAnswer = TEMPLATES[topic][lang](display);
  return {
    answerMode: "safe_basic_fallback",
    mainAnswer,
    extraInfo: "",
    caution: CAUTION[lang] || CAUTION.en,
    sourcesUsed: [],
    confidence: "Low",
    requiresExpertReview: true,
    retrieval: { method: "basic_fallback", kbMatch: "none_or_weak", topic, crop }
  };
}

module.exports = { getBasicFallback, detectTopic };
