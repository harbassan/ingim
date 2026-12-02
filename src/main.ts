import { convert, revert } from './convert.ts'

const input = document.getElementById("input") as HTMLInputElement;
const output = document.getElementById("output") as HTMLParagraphElement;

const translateBtn = document.getElementById("translate-button") as HTMLButtonElement;
const switchBtn = document.getElementById("switch-button") as HTMLButtonElement;

let convertMode = true;

translateBtn.addEventListener('click', async () => {
  const fn = convertMode ? convert : revert;
  output.textContent = `${await fn(input.value)}`;
  if (output.textContent && output.classList.contains("placeholder")) {
    output.classList.remove("placeholder");
  } else if (!output.textContent) {
    output.classList.add("placeholder");
    output.textContent = "Translation";
  }
});

switchBtn.addEventListener('click', () => {
  convertMode = !convertMode;
  switchBtn.classList.toggle("active")
  switchText()
});

function switchText() {
  const temp = output.innerText
  output.innerText = input.value
  input.value = temp
};
