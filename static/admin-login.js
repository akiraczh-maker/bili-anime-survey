const toggle = document.getElementById("toggle");
const password = document.getElementById("password");
toggle.hidden = false;
toggle.addEventListener("click", () => {
  const show = password.type === "password";
  password.type = show ? "text" : "password";
  toggle.textContent = show ? "隐藏" : "显示";
});
