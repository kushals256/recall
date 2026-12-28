/* The made-up chats this page is built from: they float on the sea, sink below it, and are what
   the search field searches. Nobody's real messages are here. Newest first.
   [who, chat, when, text, more]   who "" = sent by you.   more.thing = the answer to lift out. */
window.CHATS = (() => {
  const main = [
    ["Your bank", "", "Today, 10:41", "482913 is your one-time code for a payment of ₹2,400. Don't share it with anyone", { thing: "bubble", label: "One-time code", value: "482 913", also: "otp bank" }],
    ["Mom", "", "Sat 19 Dec", "Plumber's number is 98765 43210, he comes after 11", { thing: "phone", label: "The plumber", value: "98765 43210", also: "phone" }],
    ["Arjun", "Flat 302", "Thu 17 Dec", "Your share of the electricity bill is ₹2,400, pay by Sunday", { thing: "money", label: "You owe Arjun", value: "₹2,400", also: "money owe" }],
    ["Meera", "Goa trip", "Tue 15 Dec", "Whose flight lands first? I'll wait at the airport"],
    ["Karthik R", "Goa trip", "Mon 14 Dec", "Tickets booked! Flight to Goa, Friday 6:25 am, PNR K7QX2M", { thing: "paper", label: "Flight to Goa, PNR", value: "K7QX2M", also: "booking plane" }],
    ["", "Goa trip", "Sun 13 Dec", "I'll book the Goa flights tonight"],
    ["Priya Sharma", "Home", "Sat 12 Dec", "Router is fixed. Wifi is still Sharma_5G, password is Monsoon@2417", { thing: "key", label: "Wi-Fi password", value: "Monsoon@2417", also: "internet" }],
    ["Rahul Mehta", "Wedding gang", "Fri 11 Dec", "Music night is Friday the 15th, 7 pm. Dress code is pastel"],
    ["Dr. Rao's clinic", "", "Thu 10 Dec", "Your dentist appointment is moved to Monday, 4:30 pm", { thing: "paper", label: "Dentist", value: "Monday, 4:30 pm", also: "doctor" }],
    ["Meera", "", "Wed 9 Dec", "Flat 4B, 12 Lake Road. Blue gate, ring twice", { thing: "house", label: "Meera's address", value: "Flat 4B, 12 Lake Road", also: "address home" }],
    ["Neha Agarwal", "Office ops", "Tue 8 Dec", "Here's the sheet with everyone's shifts: docs.example/shifts", { thing: "link", label: "Shifts sheet", value: "docs.example/shifts", also: "link" }],
    ["Rahul Mehta", "", "Sat 5 Dec", "Gate code is 7431, second floor on the left", { thing: "key", label: "Rahul's gate code", value: "7431" }],
    ["Ananya Iyer", "Wedding gang", "Fri 4 Dec", "Save the date! Saturday 16 January, Udaipur. Invite attached", { thing: "envelope", label: "Ananya's wedding", value: "Sat 16 January, Udaipur", also: "wedding invite pdf" }],
    ["Rahul Mehta", "", "Thu 3 Dec", "What's the wi-fi pwd at your place? Guests are coming at 8"],
    ["", "Rahul Mehta", "Thu 3 Dec", "Wifi is Sharma_5G, password: Monsoon@2417"],
    ["Dad", "Home", "Wed 2 Dec", "Car insurance.pdf", { thing: "paper", label: "Car insurance, policy number", value: "KA-2231-7745", inside: "a PDF", also: "policy number document" }],
    ["Mom", "", "Tue 1 Dec", "Lemon cake: 3 eggs, 200 g flour, 1 cup curd, bake 40 minutes", { thing: "paper", label: "Mom's lemon cake", value: "3 eggs, 200 g flour, 1 cup curd", also: "recipe" }],
    ["Karthik R", "Flat hunt", "Sat 28 Nov", "Owner said wifi is included, will share the password after the deposit"],
    ["Neha Agarwal", "Office ops", "Fri 20 Nov", "Guest WiFi password changes every month, ask IT for the new one"],
    ["Karthik R", "Flat hunt", "Sat 14 Nov", "Rent is ₹32,000 a month, deposit is two months", { thing: "money", label: "Rent", value: "₹32,000 a month", also: "money flat" }],
  ];
  // Everyday talk. ">" = sent by you. In order, newest to oldest.
  const talk = `Reached?|>On my way|Five minutes|Did you eat?|>Running late, start without me|Which gate are you at?|Traffic is mad today|Landing at 6:40|>Send me the address again?|Sent you the photos from Sunday|Can you pick up milk?|>Done|Meeting moved to 3|Look at the sky right now|The train is on time for once|>Call me when you're free|Don't tell her, it's a surprise|Happy birthday!!|>Thank you!!|Is the shop still open?|This song reminded me of you|We got the flat!!|>No way|Boxes everywhere|How's the new place?|Come over, I made too much food|>Save me a seat|Where did we park?|Keys are under the blue pot|Lunch on Thursday?|>Perfect|The new burger place?|Don't forget the tickets|Bring a sweater, it's cold up here|She said yes|>I'm crying|Congratulations you two|Tell Dad I called|Grandma wants a video call|>Give me ten minutes|The cake is in the fridge|Found your blue jacket|Can we talk later?|>Of course|Proud of you|How did the interview go?|>They offered me the job|I knew it|Thanks for yesterday|Sleep well|Get well soon|The dog ate the charger|>Not again|Hahaha stop|What was the name of that cafe?|>The one by the bookshop|Same time next week?|Final version, I promise|final_v7_really_final.pdf|The client loved it|Need it by 5|>Signed, sent, done|Can you send the invoice again?|Rent's paid|Lift isn't working, take the stairs|Power cut here, you?|>Same|Water comes at 7 today|Home at last|Left my umbrella at yours|He took his first steps today|>Send the video|First day of school|Look at that little bag|When are you coming home?|>Booked. See you on the 24th|I'm at the airport|Row 14, window|Second exit, then call me|Are you up?|>Can't sleep|Look at the moon|First rain of the year|Mango season, finally|Saved you the last piece|Who's bringing the speaker?|>I'm in|Me too|Best day ever|Let's do this every year|Doctor says all clear|>Told you it would be fine|Love you|>Love you too|Miss you already|Say hi to everyone|Look what I found in the attic|Old photos, you have to see these|>That was the best trip|Happy new year!!|Where did the year go?|It's a girl|>Tell me everything|We miss you here|Our first office, look|Is it muted?|>You're on mute|Baked bread. Again|Stay home, stay safe|>Movie night on call?|Got the visa!!|Last day at work today|One more for the road?|Sunrise from the top|>Worth every step|Who has the tent?|My legs are gone|Train leaves at 5, platform 3|Wait for me|New number, please save it|>Who is this?|Is this Priya?|Joined using the group link|Welcome to the group!|>Hello everyone|Nice meeting you today|Hi, it's Arjun from the trek`.split("|");

  const cast = ["Priya Sharma", "Rahul Mehta", "Mom", "Meera", "Karthik R", "Ananya Iyer", "Arjun", "Dad", "Neha Agarwal", "Kabir"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const newest = Date.UTC(2026, 10, 30), oldest = Date.UTC(2019, 2, 14);
  const rest = talk.map((t, i) => {
    const mine = t[0] === ">";
    const d = new Date(newest - (newest - oldest) * (i / (talk.length - 1)));
    return { who: mine ? "" : cast[(i * 7 + (i >> 2)) % cast.length], chat: "", when: `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`, text: mine ? t.slice(1) : t };
  });
  return main.map(([who, chat, when, text, more]) => ({ who, chat, when, text, ...more })).concat(rest);
})();
