# WhatsApp messages

Buyers get four messages, from the broker's own WhatsApp business number: a link to confirm a visit, the confirmed visit, a reminder, and a cancellation. Until a number is connected nothing is sent, and staff send links from their own WhatsApp as before.

Meta's own documentation could not be opened while this was built. The request and report formats come from search results and published code libraries, and were tested only against a stand-in. **Send one real message to your own phone before any buyer gets one.**

## What is needed

1. A Meta Business account, verified, with a WhatsApp Business account in it.
2. A phone number for each broker. Check with Meta what happens to a number that is already used in the WhatsApp app.
3. A Meta app with the WhatsApp product, and a permanent (system user) token that may send messages for that account.
4. The four templates below, approved.

## Connect it

1. Log in as platform admin, **Menu**, **SMS, WhatsApp and email**, and paste the token, the app secret and a verify token. They work at once. The older way, variables on the server, still works when nothing is saved there:

   | Variable | Value |
   | --- | --- |
   | `WHATSAPP_TOKEN` | The permanent token |
   | `WHATSAPP_APP_SECRET` | The Meta app's secret. It proves that reports really come from Meta |
   | `WHATSAPP_VERIFY_TOKEN` | Any long random text you make up |
   | `WHATSAPP_LANGS` | Languages with approved templates, `hi,en` at first. Everyone else gets the first one |

2. In the Meta app's webhook settings, enter `https://YOUR_PLATFORM_HOST/api/hooks/whatsapp` and the same verify token. Subscribe to `messages`.
3. Log in as platform admin, **Messages**, and enter the broker's phone number ID and number.
4. Book a visit with your own number and check that the message arrives, that the link opens, and that **Menu, WhatsApp messages** shows it as delivered.

All brokers' numbers must be in the business account the token can use.

## Templates

Category **Utility**, body only, no header or buttons. The names and the order of the five values must be exactly these. `{{1}}` buyer, `{{2}}` broker, `{{3}}` date, `{{4}}` time, `{{5}}` link, or the broker's phone number in the cancellation.

### `visit_confirm`

English (`en`):

```text
Hello {{1}}, {{2}} has planned a plot visit for you on {{3}}, {{4}}. Please open this link to see the plots and confirm: {{5}} Your visit is booked only after you confirm. To get no more messages, reply STOP.
```

Hindi (`hi`):

```text
नमस्ते {{1}}, {{2}} ने आपके लिए {{3}} को {{4}} पर प्लॉट देखने की विज़िट रखी है। प्लॉट देखने और विज़िट पक्की करने के लिए यह लिंक खोलें: {{5}} आपके पक्का करने के बाद ही विज़िट बुक होगी। संदेश बंद करने के लिए STOP लिखें।
```

### `visit_booked`

English:

```text
Hello {{1}}, your plot visit with {{2}} is confirmed for {{3}}, {{4}}. To see the plots, change the time or cancel, open this link: {{5}} To get no more messages, reply STOP.
```

Hindi:

```text
नमस्ते {{1}}, {{2}} के साथ आपकी प्लॉट विज़िट {{3}} को {{4}} के लिए पक्की हो गई है। प्लॉट देखने, समय बदलने या रद्द करने के लिए यह लिंक खोलें: {{5}} संदेश बंद करने के लिए STOP लिखें।
```

### `visit_reminder`

English:

```text
Hello {{1}}, a reminder of your plot visit with {{2}} on {{3}}, {{4}}. If you cannot come, please change or cancel it here: {{5}} To get no more messages, reply STOP.
```

Hindi:

```text
नमस्ते {{1}}, {{2}} के साथ आपकी प्लॉट विज़िट {{3}} को {{4}} पर है। अगर आप नहीं आ सकते, तो यहाँ समय बदलें या रद्द करें: {{5}} संदेश बंद करने के लिए STOP लिखें।
```

### `visit_cancelled`

English:

```text
Hello {{1}}, your plot visit with {{2}} on {{3}}, {{4}} is cancelled. To plan another visit, please call {{5}} during working hours.
```

Hindi:

```text
नमस्ते {{1}}, {{2}} के साथ {{3}} को {{4}} की आपकी प्लॉट विज़िट रद्द हो गई है। दूसरी विज़िट रखने के लिए {{5}} पर फ़ोन करें। धन्यवाद।
```

## When something goes wrong

| What happens | What the app does |
| --- | --- |
| WhatsApp says "slow down", or cannot be reached at all | Waits and tries again. Nothing went out |
| WhatsApp refuses the message | Shows **Nahi gaya**. The office and the visit's agent are told |
| The answer is lost, or the server stops midway | Shows **Pata nahi** and is never sent again by itself. A person decides |
| WhatsApp's delivery report arrives later | Settles it: delivered, read or failed |
| The visit was moved, cancelled or is over | The old message is dropped |
| The buyer replies STOP | No more messages. START allows them again |

A buyer's other replies are not stored. The team is told that the buyer wrote and should call.
