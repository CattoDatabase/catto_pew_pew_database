const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const lobbiesEl = document.getElementById("lobbies");
const form = document.getElementById("lobbyForm");
const msg = document.getElementById("submitMessage");
const removalBox = document.getElementById("removalBox");
const removalCodeEl = document.getElementById("removalCode");

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

async function loadLobbies() {
  lobbiesEl.innerHTML = '<p class="muted">Loading...</p>';

  const { data, error } = await sb.from("lobbies")
    .select("id, code, region, players, owner_name, note, created_at, expires_at")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) {
    lobbiesEl.innerHTML =
      `<p class="message">Could not load lobbies: ${escapeHtml(error.message)}</p>`;
    return;
  }

  if (!data.length) {
    lobbiesEl.innerHTML =
      '<div class="empty"><strong>No active lobbies.</strong><br><span class="muted">Be the first to submit one!</span></div>';
    return;
  }

  lobbiesEl.innerHTML = data.map(l => `
    <article class="lobby">

      <div class="lobby-info">

        <div>
          <span class="badge">ONLINE</span>
        </div>

        <div class="code">
          ${escapeHtml(l.code)}
        </div>

        <div class="meta">
          ${escapeHtml(l.region)} •
          ${l.players} player${l.players == 1 ? "" : "s"}
        </div>

        <div class="owner">
          Owner: ${escapeHtml(l.owner_name || "Unknown")}
        </div>

        <div class="created">
          Created: ${new Date(l.created_at).toLocaleString()}
        </div>

        ${
          l.note
            ? `<div class="note">${escapeHtml(l.note)}</div>`
            : ""
        }

      </div>

      <div class="actions">
        <button data-copy="${escapeHtml(l.code)}">
          Copy code
        </button>

        <button class="remove" data-remove="${l.id}">
          Remove
        </button>
      </div>

    </article>
  `).join("");

  document.querySelectorAll("[data-copy]").forEach(b => {
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);

        b.textContent = "Copied!";

        setTimeout(() => {
          b.textContent = "Copy code";
        }, 1200);

      } catch {
        alert("Could not copy the code.");
      }
    };
  });

  document.querySelectorAll("[data-remove]")
    .forEach(b => {
      b.onclick = () => removeLobby(b.dataset.remove);
    });
}


form.addEventListener("submit", async e => {
  e.preventDefault();

  msg.textContent = "Submitting...";
  removalBox.classList.add("hidden");

  const code =
    document.getElementById("code").value.trim().toUpperCase();

  const owner_name =
    document.getElementById("ownerName").value.trim();

  const region =
    document.getElementById("region").value;

  const players =
    Number(document.getElementById("players").value);

  const note =
    document.getElementById("note").value.trim();


  if (
    !code ||
    !owner_name ||
    owner_name.length > 32 ||
    note.length > 300 ||
    !Number.isInteger(players) ||
    players < 1 ||
    players > 99
  ) {
    msg.textContent = "Please enter valid lobby details.";
    return;
  }


  // The removal token is shown only once to the submitter.
  const removal_token =
    crypto.randomUUID().replaceAll("-", "");

  // Lobbies do not automatically expire.
  const expires_at =
    "9999-12-31T23:59:59.000Z";


  const { error } = await sb.from("lobbies").insert({
    code,
    owner_name,
    region,
    players,
    note,
    removal_token,
    expires_at
  });


  if (error) {
    msg.textContent =
      `Submit failed: ${error.message}`;

    console.error(
      "Supabase submit error:",
      error
    );

    return;
  }


  msg.textContent = "Lobby submitted!";

  removalCodeEl.textContent =
    removal_token;

  removalBox.classList.remove("hidden");

  form.reset();

  document.getElementById("players").value = 1;

  await loadLobbies();
});


async function removeLobby(id) {
  const token = prompt(
    "Enter the removal code you received when you submitted this lobby:"
  );

  if (!token) return;


  const { data, error } = await sb.rpc("remove_lobby", {
    p_id: Number(id),
    p_token: token.trim()
  });


  if (error || data !== true) {
    alert(
      "Incorrect removal code or the lobby no longer exists."
    );

    return;
  }


  await loadLobbies();
}


document.getElementById("refresh").onclick =
  loadLobbies;

loadLobbies();
