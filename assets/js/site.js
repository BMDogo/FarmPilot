document.getElementById("year").textContent = new Date().getFullYear();
document
  .getElementById("menuToggle")
  .addEventListener("click", () =>
    document.getElementById("nav").classList.add("open"),
  );
document.body.addEventListener("click", (e) => {
  if (
    e.target.id !== "menuToggle" &&
    e.target.id !== "nav"
  ) {
    document.getElementById("nav").classList.remove("open");
  }
});