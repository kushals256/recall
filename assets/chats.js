/* Fictional conversations for the browser demo. Extra fields give a message
   an attachment label, context in its chat, or a sample Quick Search value. */
window.CHATS = (() => {
  const main = [
    ["Priya Sharma", "Weekend plans", "Yesterday", "Our Goa flights are booked. Tickets attached!", {
      thing:"paper", label:"Flights.pdf", value:"Goa · Friday, 6:25 am", also:"flight ticket plane pdf", before:"Did you get the early flight?", after:"Perfect! I’ll book a cab for 4."
    }],
    ["Weekend plans", "", "Tue", "Goa boarding pass · Gate 6, seat 12A", {
      thing:"photo", label:"Text in photo", value:"Gate 6, seat 12A", also:"ticket photo airport", story:"boarding", before:"I’m through security. Which gate?", after:"See you at gate 6!"
    }],
    ["Mum", "", "Sun", "Lemon cake · 2 lemons, 3 eggs, 180 g flour", {
      thing:"photo", label:"Text in photo", value:"2 lemons, 3 eggs, 180 g flour", also:"baking recipe picture", before:"Could you send that page from your recipe book?", after:"Making this on Sunday!"
    }],
    ["Kabir Shah", "Flatmates", "Fri", "Your share of the rent is ₹12,500 this month.", {
      thing:"money", label:"Amount", value:"₹12,500", also:"flat share", before:"How much do I owe for the flat?", after:"Sent, thank you."
    }],
    ["Your bank", "", "Today, 10:41", "•••••• is your one-time code for a payment of ₹2,400. Don't share it with anyone", { thing: "bubble", label: "One-time code", value: "••••••", also: "otp bank" }],
    ["Mom", "", "Sat 19 Dec", "Plumber's number is 98765 43210, he comes after 11", { thing: "phone", label: "The plumber", value: "98765 43210", also: "phone" }],
    ["Arjun", "Flat 302", "Thu 17 Dec", "Your share of the electricity bill is ₹2,400, pay by Sunday", { story: "bill", before: "The electricity bill came in?", after: "Thanks, sending it now.", thing: "money", label: "You owe Arjun", value: "₹2,400", also: "money owe" }],
    ["Meera", "Goa trip", "Tue 15 Dec", "Whose flight lands first? I'll wait at the airport"],
    ["Karthik R", "Goa trip", "Mon 14 Dec", "Tickets booked! Flight to Goa, Friday 6:25 am, PNR K7QX2M", { thing: "paper", label: "Flight to Goa, PNR", value: "K7QX2M", also: "booking plane" }],
    ["", "Goa trip", "Sun 13 Dec", "I'll book the Goa flights tonight"],
    ["Priya Sharma", "Home", "Sat 12 Dec", "Router is fixed. Wifi is still Sharma_5G, password is ••••••••", { before:"Did you change the Wi-Fi password?",after:"Connected. Thanks!", thing: "key", label: "Wi-Fi password", value: "••••••••", also: "internet" }],
    ["Rahul Mehta", "Wedding gang", "Fri 11 Dec", "Music night is Friday the 15th, 7 pm. Dress code is pastel", {story:"music", before:"What’s the plan for Friday?", after:"I’ve got just the outfit."}],
    ["Dr. Rao's clinic", "", "Thu 10 Dec", "Your dentist appointment is moved to Monday, 4:30 pm", { thing: "paper", label: "Dentist", value: "Monday, 4:30 pm", also: "doctor" }],
    ["Meera", "", "Wed 9 Dec", "Flat 4B, 12 Lake Road. Blue gate, ring twice", { thing: "house", label: "Meera's address", value: "Flat 4B, 12 Lake Road", also: "address home" }],
    ["Neha Agarwal", "Office ops", "Tue 8 Dec", "Here's the sheet with everyone's shifts: docs.example/shifts", { story:"shifts", before:"Where do I check the weekend rota?", after:"Got it, I’ve got Saturday morning.", thing: "link", label: "Shifts sheet", value: "docs.example/shifts", also: "link" }],
    ["Rahul Mehta", "", "Sat 5 Dec", "Gate code is ••••, second floor on the left", { thing: "key", label: "Rahul's gate code", value: "••••" }],
    ["Ananya Iyer", "Wedding gang", "Fri 4 Dec", "Save the date! Saturday 16 January, Udaipur. Invite attached", { story: "invite", before:"When should I book my tickets for?", after:"Wouldn’t miss it!", thing: "envelope", label: "Ananya's wedding", value: "Sat 16 January, Udaipur", also: "wedding invite pdf" }],
    ["Rahul Mehta", "", "Thu 3 Dec", "What's the wi-fi pwd at your place? Guests are coming at 8"],
    ["", "Rahul Mehta", "Thu 3 Dec", "Wifi is Sharma_5G, password: ••••••••"],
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
    const senderIndex = mine ? Math.max(0, i-1) : i;
    const contact = cast[(senderIndex * 7 + (senderIndex >> 2)) % cast.length];
    return { who: mine ? "" : contact, chat: mine ? contact : "", when: `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`, text: mine ? t.slice(1) : t };
  });
  return main.map(([who, chat, when, text, more]) => ({ who, chat, when, text, ...more })).concat(rest);
})();
