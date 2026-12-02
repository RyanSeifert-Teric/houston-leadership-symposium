const checklistForm = document.querySelector("#checklist-form");
checklistForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = checklistForm.querySelector("button");
  const status = document.querySelector("#checklist-status");
  const data = new FormData(checklistForm);
  button.disabled = true;
  button.textContent = "Sending...";
  status.textContent = "";
  try {
    const response = await fetch("/api/checklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: data.get("email"), website: data.get("website") }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || "The checklist could not be sent.");
    status.textContent = "Your checklist is on its way. Check your inbox for the PDF.";
    checklistForm.reset();
  } catch (error) {
    status.textContent = error.message || "Please try again or contact Bill.";
  } finally {
    button.disabled = false;
    button.textContent = "Email me the checklist";
  }
});
