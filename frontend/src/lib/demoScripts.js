// SIMULATED conversations used only in clearly-labelled demo mode. Synthetic patients.
const rajesh = [
  { speaker: "nurse", text: "Namaskara Rajesh avare, enu thondare aagthide ivattu?" },
  { speaker: "patient", text: "Madam, ede alli tumba bhaara ide... chest discomfort, like something heavy is sitting here." },
  { speaker: "patient", text: "Pain started 15... maybe 50 minutes ago, I was climbing the stairs at the bus stand." },
  { speaker: "patient", text: "Swalpa usiru kattuthide, breathless feeling. Left kai alli kooda kelavu sala novu barutte." },
  { speaker: "nurse", text: "Bevaru barthaa ide? Any sweating?" },
  { speaker: "patient", text: "Haudu, swalpa bevaru. Nanage sugar ide, metformin tagothini. BP maatre kooda ide, hesaru gottilla." },
  { speaker: "patient", text: "Allergy enu illa... actually ondu sala penicillin injection kottaga rash aagittu." },
];

const lakshmi = [
  { speaker: "nurse", text: "Vanakkam Lakshmi, enna problem-nu sollunga." },
  { speaker: "patient", text: "Rendu naala kaichal irukku, fever since two days, night la romba adhigama irukku." },
  { speaker: "patient", text: "Thalai vali, headache mostly front side la, light paatha kannu koosudhu." },
  { speaker: "patient", text: "Nethu night Paracetamol 650 oru tablet pottaen, konjam kammi aachu." },
  { speaker: "nurse", text: "Vomiting irukka? Neck pain edhavadhu?" },
  { speaker: "patient", text: "Vomiting illa, but udambu vali irukku. Neck konjam stiff maadhiri irukku... theriyala, thoonguna position-a irukkalaam." },
  { speaker: "patient", text: "Allergy edhuvum illa madam." },
];

const imran = [
  { speaker: "nurse", text: "Namaste Imran ji, batayiye kya takleef hai?" },
  { speaker: "patient", text: "Sister, kamar ke neeche dard hai, lower back mein, teen-chaar din se." },
  { speaker: "patient", text: "Gym mein deadlift kar raha tha tab start hua. Kabhi kabhi dard right leg mein bhi jaata hai." },
  { speaker: "patient", text: "Dard around 6 out of 10 hai, subah zyada hota hai... nahi, shaam ko zyada. Pata nahi exactly." },
  { speaker: "nurse", text: "Koi dawai li? Peshab mein koi problem?" },
  { speaker: "patient", text: "Do baar Combiflam li thi. Peshab normal hai. Allergy koi nahi." },
];

const generic = [
  { speaker: "nurse", text: "Hello, please tell me what problem brought you here today." },
  { speaker: "patient", text: "I have had a cough for about a week, and since yesterday a little fever." },
  { speaker: "patient", text: "No other medicines, no allergies that I know of." },
];

export function scriptFor(patient) {
  const n = (patient?.name || "").toLowerCase();
  if (n.includes("rajesh")) return rajesh;
  if (n.includes("lakshmi")) return lakshmi;
  if (n.includes("imran")) return imran;
  return generic;
}
