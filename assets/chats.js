/* Fictional conversations for the browser demo. Extra fields give a message
   an attachment label, context in its chat, or a sample Quick Search value. */
function sampleIndex() {
  const main = [
    ["Jay", "Weekend plans", "Yesterday", "Bali flights booked. Tickets attached!", {
      thing:"paper", label:"Flights.pdf", value:"Bali · Friday, 6:25 am", also:"flight ticket plane pdf", before:"Did you get the early flight?", after:"Perfect! I’ll book a cab for 4."
    }],
    ["Sam", "Weekend plans", "Tue", "Bali boarding pass · Gate 6, seat 12A", {
      thing:"photo", label:"Text in photo", value:"Gate 6, seat 12A", also:"ticket photo airport", story:"boarding", before:"I’m through security. Which gate?", after:"See you at gate 6!"
    }],
    ["Tara", "", "Sun", "Lemon cake · 2 lemons, 3 eggs, 180 g flour", {
      thing:"photo", label:"Text in photo", value:"2 lemons, 3 eggs, 180 g flour", also:"baking recipe picture", before:"Could you send that page from your recipe book?", after:"Making this on Sunday!"
    }],
    ["Sam", "Flatmates", "Fri", "Your share of the rent is $1,250 this month.", {
      thing:"money", label:"Amount", value:"$1,250", also:"flat share", before:"How much do I owe for the flat?", after:"Sent, thank you."
    }],
    ["Your bank", "", "Today, 10:41", "•••••• is your one-time code for a payment of $84. Don't share it with anyone", { thing: "bubble", label: "One-time code", value: "••••••", also: "otp bank" }],
    ["Tara", "", "Sat 19 Dec", "Plumber's number is 98765 43210, he comes after 11", { thing: "phone", label: "The plumber", value: "98765 43210", also: "phone" }],
    ["Sam", "Flat 302", "Thu 17 Dec", "Your share of the electricity bill is ₹84, pay by Sunday", { story: "bill", before: "The electricity bill came in?", after: "Thanks, sending it now.", thing: "money", label: "You owe Sam", value: "₹84", also: "money owe" }],
    ["Tara", "Bali trip", "Tue 15 Dec", "Whose flight lands first? I'll wait at the airport"],
    ["Rey", "Bali trip", "Mon 14 Dec", "Tickets booked! Flight to Bali, Friday 6:25 am, PNR K7QX2M", { thing: "paper", label: "Flight to Bali, PNR", value: "K7QX2M", also: "booking plane" }],
    ["", "Bali trip", "Sun 13 Dec", "I'll book the Bali flights tonight"],
    ["Sara", "Home", "Sat 12 Dec", "Router is fixed. Wifi is still Home_5G, password is ••••••••", { before:"Did you change the Wi-Fi password?",after:"Connected. Thanks!", thing: "key", label: "Wi-Fi password", value: "••••••••", also: "internet" }],
    ["Sara", "Wedding gang", "Fri 11 Dec", "Music night is Friday the 15th, 7 pm. Dress code is pastel", {story:"music", before:"What’s the plan for Friday?", after:"I’ve got just the outfit."}],
    ["Dental clinic", "", "Thu 10 Dec", "Your dentist appointment is moved to Monday, 4:30 pm", { thing: "paper", label: "Dentist", value: "Monday, 4:30 pm", also: "doctor" }],
    ["Tara", "", "Wed 9 Dec", "Flat 4B, 12 Lake Road. Blue gate, ring twice", { thing: "house", label: "Tara's address", value: "Flat 4B, 12 Lake Road", also: "address home" }],
    ["Sia", "Office ops", "Tue 8 Dec", "Here's the sheet with everyone's shifts: docs.example/shifts", { story:"shifts", before:"Where do I check the weekend rota?", after:"Got it, I’ve got Saturday morning.", thing: "link", label: "Shifts sheet", value: "docs.example/shifts", also: "link" }],
    ["Sara", "", "Sat 5 Dec", "Gate code is ••••, second floor on the left", { thing: "key", label: "Sara's gate code", value: "••••" }],
    ["Anya", "Wedding gang", "Fri 4 Dec", "Save the date! Saturday 16 January, Villa Sol, Lisbon. Invite attached", { story: "invite", before:"When should I book my tickets for?", after:"Wouldn’t miss it!", thing: "envelope", label: "Anya's wedding", value: "Sat 16 January, Lisbon", also: "wedding invite pdf" }],
    ["Sara", "", "Thu 3 Dec", "What's the wi-fi pwd at your place? Guests are coming at 8"],
    ["", "Sara", "Thu 3 Dec", "Wifi is Home_5G, password: ••••••••"],
    ["Rey", "Home", "Wed 2 Dec", "Car insurance.pdf", { thing: "paper", label: "Car insurance, policy number", value: "KA-2231-7745", inside: "a PDF", also: "policy number document" }],
    ["Tara", "", "Tue 1 Dec", "Lemon cake: 3 eggs, 200 g flour, 1 cup curd, bake 40 minutes", { thing: "paper", label: "Tara's lemon cake", value: "3 eggs, 200 g flour, 1 cup curd", also: "recipe" }],
    ["Rey", "Brooklyn apartments", "Sat 28 Nov", "Owner said wifi is included, will share the password after the deposit"],
    ["Sia", "Office ops", "Fri 20 Nov", "Guest WiFi password changes every month, ask IT for the new one"],
    ["Rey", "Brooklyn apartments", "Sat 14 Nov", "Rent is $3,200 a month, deposit is two months", { thing: "money", label: "Rent", value: "$3,200 a month", also: "money flat" }],
  ];
  // Everyday talk. ">" = sent by you. In order, newest to oldest.
  const talk = `Reached?|>On my way|Five minutes|Did you eat?|>Running late, start without me|Which gate are you at?|Traffic is mad today|Landing at 6:40|>Send me the address again?|Sent you the photos from Sunday|Can you pick up milk?|>Done|Meeting moved to 3|Look at the sky right now|The train is on time for once|>Call me when you're free|Don't tell her, it's a surprise|Happy birthday!!|>Thank you!!|Is the shop still open?|This song reminded me of you|We got the flat!!|>No way|Boxes everywhere|How's the new place?|Come over, I made too much food|>Save me a seat|Where did we park?|Keys are under the blue pot|Lunch on Thursday?|>Perfect|The new burger place?|Don't forget the tickets|Bring a sweater, it's cold up here|She said yes|>I'm crying|Congratulations you two|Tell Rey I called|Grandma wants a video call|>Give me ten minutes|The cake is in the fridge|Found your blue jacket|Can we talk later?|>Of course|Proud of you|How did the interview go?|>They offered me the job|I knew it|Thanks for yesterday|Sleep well|Get well soon|The dog ate the charger|>Not again|Hahaha stop|What was the name of that cafe?|>The one by the bookshop|Same time next week?|Final version, I promise|final_v7_really_final.pdf|The client loved it|Need it by 5|>Signed, sent, done|Can you send the invoice again?|Rent's paid|Lift isn't working, take the stairs|Power cut here, you?|>Same|Water comes at 7 today|Home at last|Left my umbrella at yours|He took his first steps today|>Send the video|First day of school|Look at that little bag|When are you coming home?|>Booked. See you on the 24th|I'm at the airport|Row 14, window|Second exit, then call me|Are you up?|>Can't sleep|Look at the moon|First rain of the year|Mango season, finally|Saved you the last piece|Who's bringing the speaker?|>I'm in|Me too|Best day ever|Let's do this every year|Doctor says all clear|>Told you it would be fine|Love you|>Love you too|Miss you already|Say hi to everyone|Look what I found in the attic|Old photos, you have to see these|>That was the best trip|Happy new year!!|Where did the year go?|It's a girl|>Tell me everything|We miss you here|Our first office, look|Is it muted?|>You're on mute|Baked bread. Again|Stay home, stay safe|>Movie night on call?|Got the visa!!|Last day at work today|One more for the road?|Sunrise from the top|>Worth every step|Who has the tent?|My legs are gone|Train leaves at 5, platform 3|Wait for me|New number, please save it|>Who is this?|Is this Jay?|Joined using the group link|Welcome to the group!|>Hello everyone|Nice meeting you today|Hi, it's Sam from the trek`.split("|");

  const cast = ["Jay", "Sara", "Tara", "Rey", "Anya", "Sam", "Sia"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const newest = Date.UTC(2026, 10, 30), oldest = Date.UTC(2019, 2, 14);
  const rest = talk.map((t, i) => {
    const mine = t[0] === ">";
    const d = new Date(newest - (newest - oldest) * (i / (talk.length - 1)));
    const senderIndex = mine ? Math.max(0, i-1) : i;
    const contact = cast[(senderIndex * 7 + (senderIndex >> 2)) % cast.length];
    return { who: mine ? "" : contact, chat: mine ? contact : "", when: `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`, text: mine ? t.slice(1) : t };
  });
  const chats = main.map(([who, chat, when, text, more]) => ({ who, chat, when, text, ...more })).concat(rest);

  /* ---------- search: the app's own rules, in miniature ----------
     A word matches as typed (from its start), by how it sounds, or by a word that means the same. */
  const SAME = [["password", "pwd", "passwd", "passcode"], ["wifi", "wlan"], ["otp", "code"], ["address", "location", "addr"], ["call", "phone", "ring"]];
  const SKIP = new Set("what whats when where who which why how is are was were the a an my me i to for of in on at about did does do has have any tell can you please find send get it its this that with from and or".split(" "));
  const sounds = (w) => {
    if (/\d/.test(w)) return "";
    w = w.replace(/ph/g, "f").replace(/ck/g, "k").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/w/g, "v").replace(/z/g, "j").replace(/q/g, "k").replace(/x/g, "ks").replace(/[^a-z]/g, "");
    let out = "", prev = "";
    [...w].forEach((c, i) => {
      if ((c === "h" && i && !/[aeiou]/.test(w[i - 1])) || c === "a") return;
      if (c === "y" && i === w.length - 1) c = "i";
      if (c !== prev) out += prev = c;
    });
    return out.length > 2 ? out : "";                              // two letters sound like too much
  };
  const words = (t) => [...t.matchAll(/wi[- ]fi|[\p{L}\p{N}@_₹,]+/giu)].map((m) => {
    const w = m[0].toLowerCase().replace(/^wi[- ]fi$/, "wifi").replace(/^₹|,/g, "");
    return { at: m.index, end: m.index + m[0].length, w, s: sounds(w) };
  });
  const same = (a, b) => a.startsWith(b) || SAME.some((g) => g.includes(a) && g.includes(b));
  const docs = chats.map((c) => ({ text: words(c.text), rest: words([c.who, c.chat, c.label, c.value, c.also].filter(Boolean).join(" ")) }));

  function search(query) {
    const every = words(query), q = every.filter((t) => !SKIP.has(t.w)), want = q.length ? q : every;
    if (!want.length) return [];
    const hit = (t, k) => same(t.w, k.w) || (k.s && t.s === k.s);
    return docs.map((d, id) => {
      const marks = []; let score = chats[id].thing ? 0.7 : 0;
      for (const k of want) {
        const here = d.text.filter((t) => hit(t, k));
        if (here.length) { marks.push(...here); score += 1.2; } else if (d.rest.some((t) => hit(t, k))) score += 0.8; else return null;
      }
      return { id, marks, score: score - id * 0.002 };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
  }
  return {chats, search};
}

// The same fictional data and search order are used for the first render and subsequent queries.
if (typeof window === 'undefined') module.exports = sampleIndex();
else window.sampleIndex = sampleIndex();
