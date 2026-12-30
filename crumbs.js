// The sample on the Crumbs page: made-up payments that are recorded when a category is tapped.
const PAYMENTS = [["Kopitiam", "Today, bank email", 12.5], ["Grab", "Today, bank email", 18], ["Bookshop", "Yesterday, bank email", 35.9]];
const cards = document.querySelector(".cards");
const rows = [...document.querySelectorAll(".spent div")];
const model = cards.firstElementChild.cloneNode(true);
let next = 0, spent = [0, 0, 0];

function showTotals() {
  const most = Math.max(...spent, 40);
  rows.forEach((row, n) => {
    row.lastElementChild.textContent = `RM ${spent[n].toFixed(2)}`;
    row.style.setProperty("--part", spent[n] / most);
  });
}
function deal(focus) {
  const last = next >= PAYMENTS.length;
  const card = last ? document.createElement("div") : model.cloneNode(true);
  if (last) {
    card.className = "done";
    card.innerHTML = '<p>All recorded. That’s every crumb.</p><button class="button" type="button">Start again</button>';
    card.lastElementChild.onclick = () => { next = 0; spent = [0, 0, 0]; showTotals(); card.remove(); deal(true); };
  } else {
    const [shop, when, amount] = PAYMENTS[next];
    card.querySelector("b").textContent = shop;
    card.querySelector("span").textContent = when;
    card.querySelector(".amount").textContent = `RM ${amount.toFixed(2)}`;
    [...card.querySelectorAll("button")].forEach((button, n) => {
      button.onclick = () => {
        if (card.classList.contains("gone")) return;
        spent[n] += amount; next++;
        showTotals();
        card.classList.add("gone"); card.inert = true;
        setTimeout(() => card.remove(), 500);
        deal(true);
      };
    });
    card.classList.add("next");
  }
  cards.prepend(card);
  card.offsetWidth; // so that the new card moves in from its starting place
  card.classList.remove("next");
  if (focus) card.querySelector("button").focus({ preventScroll: true });
}
cards.replaceChildren();
deal(false);
