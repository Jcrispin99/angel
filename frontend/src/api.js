let csrfToken = "";

export async function request(path, data) {
  const options = { credentials: "same-origin" };
  if (data !== undefined) {
    const upload = data instanceof FormData;
    Object.assign(options, {
      method: "POST",
      headers: upload
        ? { "X-CSRFToken": csrfToken }
        : { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
      body: upload ? data : JSON.stringify(data),
    });
  }
  const response = await fetch(`/api/${path}`, options);
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      result.error || "No pudimos completar la operación. Inténtalo otra vez.",
    );
  return result;
}

export async function loadSession() {
  const session = await request("session");
  csrfToken = session.csrfToken;
  return session;
}
