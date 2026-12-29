// The address of the gift service, for example 'https://keilim-mikvah-gifts.example.workers.dev'.
// Empty = practice mode: the page works by itself with pretend payments and nothing is saved.
const SERVICE = 'https://keilim-mikvah-gifts.small-union-2746.workers.dev';
// Who receives the gifts. Every place on the page that names the nonprofit uses this line, so a change here changes all of them.
const NONPROFIT = 'Congregation Bais Tzvi Yosef Inc';
// Its tax number (EIN), printed on receipts.
const EIN = '45-2915535';
// Its mailing address, shown at the bottom of the page and on the privacy page. Keep it the same as the public address in Stripe.
const ADDRESS = '425 Tioga Ave, Kingston, PA 18704';
// What gifts are for, shown in the giving form and at the bottom of the page.
const PURPOSE = 'Your gift helps pay for the drawings, permits and building of the keilim mikvah.';
// How the gift is named on card statements. Keep it the same as in Stripe. Empty = the thank-you page does not mention it.
const STATEMENT = 'KINGSTON KEILIM MIKVAH';
// The starting total in practice mode, in dollars. With the service on, the total comes from there.
const PRACTICE_TOTAL = 3600;
// The gifts behind that total, the latest first: n = the name to show, or null for an anonymous donor; a = dollars.
const PRACTICE_DONORS = [{n: null, a: 1800}, {n: null, a: 1800}];
