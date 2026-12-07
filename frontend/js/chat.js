
const API_URL = "http://localhost:8000/api";

const token = localStorage.getItem("token");

const connectionsList = document.getElementById("connectionsList");
const messagesContainer = document.getElementById("messagesContainer");
const chatHeader = document.getElementById("chatHeader");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");

let selectedConnection = null;


// Check login
if (!token) {
    alert("Please login first!");
    window.location.href = "login.html";
}


// Fetch accepted connections and unread counts
async function loadConnections() {
    try {
        const response = await fetch(
            `${API_URL}/connections/my-connections`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const connections = await response.json();

        if (!response.ok) {
            throw new Error(connections.message || "Failed to load connections");
        }

        // Fetch unread message counts
        const unreadResponse = await fetch(
            `${API_URL}/messages/unread/count`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const unreadCounts = await unreadResponse.json();

        if (!unreadResponse.ok) {
            throw new Error(unreadCounts.message || "Failed to load unread counts");
        }

        connectionsList.innerHTML = "";

        if (connections.length === 0) {
            connectionsList.textContent = "No connections yet.";
            return;
        }

        connections.forEach(connection => {

            const button = document.createElement("button");
            button.className = "connection-item";

            // Connection name
            const name = document.createElement("span");
            name.textContent = connection.name;

            button.appendChild(name);

            // Find unread count
            const unread = unreadCounts.find(
                item =>
                    Number(item.connection_id) ===
                    Number(connection.connection_id)
            );

            if (unread && Number(unread.unread_count) > 0) {

                const badge = document.createElement("span");

                badge.className = "unread-badge";
                badge.textContent = unread.unread_count;

                button.appendChild(badge);
            }

            // Preserve active connection
            if (
                selectedConnection &&
                Number(selectedConnection.connection_id) ===
                Number(connection.connection_id)
            ) {
                button.classList.add("active");
            }

            button.addEventListener("click", () => {
                selectConnection(connection, button);
            });

            connectionsList.appendChild(button);
        });

    } catch (error) {
        console.error("Connections error:", error);
        connectionsList.textContent = "Unable to load connections.";
    }
}


// Select a connection
async function selectConnection(connection, button) {

    selectedConnection = connection;

    document.querySelectorAll(".connection-item").forEach(item => {
        item.classList.remove("active");
    });

    button.classList.add("active");

    chatHeader.textContent = `Chat with ${connection.name}`;

    messageInput.disabled = false;
    sendButton.disabled = false;

    await loadMessages(connection.connection_id);

    await markMessagesAsRead(connection.connection_id);

    // Refresh sidebar to remove unread badge
    await loadConnections();
}


// Fetch conversation history
async function loadMessages(connectionId) {

    try {
        const response = await fetch(
            `${API_URL}/messages/${connectionId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const messages = await response.json();

        if (!response.ok) {
            throw new Error(messages.message || "Failed to load messages");
        }

        messagesContainer.innerHTML = "";

        if (messages.length === 0) {
            messagesContainer.textContent =
                "No messages yet. Start a conversation!";
            return;
        }

        messages.forEach(message => {

            const messageElement = document.createElement("div");

            // Identify sent and received messages
            messageElement.className =
                Number(message.sender_id) === Number(selectedConnection.user_id)
                    ? "received-message"
                    : "sent-message";


            // Sender name
            const sender = document.createElement("small");
            sender.textContent = message.sender_name;


            // Message content
            const content = document.createElement("p");
            content.textContent = message.message;


            // Message timestamp
            const timestamp = document.createElement("small");

            const messageDate = new Date(message.created_at);

            timestamp.textContent = messageDate.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit"
            });

            timestamp.className = "message-time";


            // Append message details
            messageElement.append(sender, content, timestamp);

            messagesContainer.appendChild(messageElement);
        });

        // Automatically scroll to latest message
        messagesContainer.scrollTop = messagesContainer.scrollHeight;

    } catch (error) {
        console.error("Messages error:", error);
        messagesContainer.textContent = "Unable to load messages.";
    }
}


// Mark messages as read
async function markMessagesAsRead(connectionId) {

    try {
        await fetch(
            `${API_URL}/messages/${connectionId}/read`,
            {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

    } catch (error) {
        console.error("Read status error:", error);
    }
}


// Send a message
messageForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const message = messageInput.value.trim();

    if (!message || !selectedConnection) {
        return;
    }

    try {

        sendButton.disabled = true;

        const response = await fetch(`${API_URL}/messages`, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },

            body: JSON.stringify({
                connection_id: selectedConnection.connection_id,
                receiver_id: selectedConnection.user_id,
                message: message
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Message sending failed");
        }

        messageInput.value = "";

        await loadMessages(selectedConnection.connection_id);

        await loadConnections();

    } catch (error) {

        alert(error.message);

    } finally {

        sendButton.disabled = false;
        messageInput.focus();

    }
});


// Load connections when page opens
if (token) {
    loadConnections();
}


// Automatically refresh messages and unread counts every 3 seconds
setInterval(() => {

    if (selectedConnection) {
        loadMessages(selectedConnection.connection_id);
    }

    if (token) {
        loadConnections();
    }

}, 3000);
