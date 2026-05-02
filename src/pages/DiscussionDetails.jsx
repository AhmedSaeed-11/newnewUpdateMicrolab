import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { addReply, deleteReply, deleteThread, getThreadById, incrementThreadViews, subscribeToReplies, updateReply, updateThread } from "../lib/db";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function canManageItem(user, item) {
  if (!user || !item) return false;
  return (item.authorUid && item.authorUid === user.uid) || normalizeEmail(item.authorEmail) === normalizeEmail(user.email);
}

export default function DiscussionDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [thread, setThread] = useState(null);
  const [replies, setReplies] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [posting, setPosting] = useState(false);
  const [editingReplyId, setEditingReplyId] = useState("");
  const [editingReplyText, setEditingReplyText] = useState("");
  const [editingThread, setEditingThread] = useState(false);
  const [threadTitleDraft, setThreadTitleDraft] = useState("");
  const [threadDescDraft, setThreadDescDraft] = useState("");
  const [savingThread, setSavingThread] = useState(false);
  const [savingReply, setSavingReply] = useState(false);

  const authorName = useMemo(() => user?.displayName || (user?.email ? user.email.split("@")[0] : "User"), [user]);
  const canManageThread = canManageItem(user, thread);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);
        const t = await getThreadById(id);
        if (!mounted) return;

        setThread(t);
        setThreadTitleDraft(t?.title || "");
        setThreadDescDraft(t?.desc || "");
        setLoading(false);

        if (t) await incrementThreadViews(id);
      } catch (e) {
        console.error(e);
        setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [id]);

  useEffect(() => {
    const unsub = subscribeToReplies(id, (data) => setReplies(data || []));
    return () => unsub?.();
  }, [id]);

  const onPostReply = async () => {
    const text = replyText.trim();
    if (!text) return;

    if (!user) {
      alert("Please sign in first.");
      nav("/auth", { state: { from: `/discussion/${id}` } });
      return;
    }

    setPosting(true);
    try {
      await addReply(id, { text, author: authorName, authorEmail: user.email || "", authorUid: user.uid || "" });
      setReplyText("");
    } catch (e) {
      alert(e?.message || "Failed to post reply");
    } finally {
      setPosting(false);
    }
  };

  const startEditingReply = (reply) => {
    setEditingReplyId(reply.id);
    setEditingReplyText(reply.text || "");
  };

  const saveEditedReply = async () => {
    const nextText = editingReplyText.trim();
    if (!editingReplyId || !nextText) return;

    setSavingReply(true);
    try {
      await updateReply(id, editingReplyId, { text: nextText });
      setEditingReplyId("");
      setEditingReplyText("");
    } catch (e) {
      alert(e?.message || "Failed to update reply.");
    } finally {
      setSavingReply(false);
    }
  };

  const removeReply = async (reply) => {
    if (!canManageItem(user, reply)) return;
    if (!window.confirm("Delete this reply?")) return;

    try {
      await deleteReply(id, reply.id);
      if (editingReplyId === reply.id) {
        setEditingReplyId("");
        setEditingReplyText("");
      }
    } catch (e) {
      alert(e?.message || "Failed to delete reply.");
    }
  };

  const saveThreadEdits = async () => {
    const nextTitle = threadTitleDraft.trim();
    const nextDesc = threadDescDraft.trim();
    if (!canManageThread || !nextTitle || !nextDesc) return;

    setSavingThread(true);
    try {
      await updateThread(id, { title: nextTitle, desc: nextDesc });
      setThread((current) => current ? { ...current, title: nextTitle, desc: nextDesc } : current);
      setEditingThread(false);
    } catch (e) {
      alert(e?.message || "Failed to update discussion.");
    } finally {
      setSavingThread(false);
    }
  };

  const removeThread = async () => {
    if (!canManageThread) return;
    if (!window.confirm(`Delete discussion "${thread?.title || "this discussion"}"?`)) return;

    try {
      await deleteThread(id);
      nav("/community");
    } catch (e) {
      alert(e?.message || "Failed to delete discussion.");
    }
  };

  if (loading) return <div className="container my-5 text-muted">Loading...</div>;

  if (!thread) {
    return (
      <div className="container my-5">
        <Link to="/community" className="fw-semibold text-decoration-none">← Back to Discussions</Link>
        <div className="alert alert-warning mt-3">Discussion not found.</div>
      </div>
    );
  }

  return (
    <div className="discussion-details-page">
      <div className="container my-5">
        <Link to="/community" className="fw-semibold text-decoration-none">← Back to Discussions</Link>

        <div className="card p-4 mt-3 mb-4 shadow-sm border-0">
          {editingThread ? (
            <>
              <input className="form-control fw-bold mb-3" value={threadTitleDraft} onChange={(e) => setThreadTitleDraft(e.target.value)} />
              <textarea className="form-control" rows="6" value={threadDescDraft} onChange={(e) => setThreadDescDraft(e.target.value)} />
              <div className="d-flex gap-2 mt-3">
                <button className="btn btn-primary" onClick={saveThreadEdits} disabled={savingThread}>{savingThread ? "Saving..." : "Save Changes"}</button>
                <button className="btn btn-outline-secondary" onClick={() => { setEditingThread(false); setThreadTitleDraft(thread.title || ""); setThreadDescDraft(thread.desc || ""); }} disabled={savingThread}>Cancel</button>
              </div>
            </>
          ) : (
            <>
              <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                <h4 className="fw-bold m-0">{thread.title}</h4>
                <div className="d-flex align-items-center gap-2 flex-wrap justify-content-end">
                  <span className="badge bg-light text-dark">{thread.author || "User"}</span>
                  {canManageThread ? (
                    <>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => setEditingThread(true)}>Edit</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={removeThread}>Delete</button>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="text-muted small mt-3">Course Name: <strong>{thread.courseName || "General"}</strong></div>
              <div className="text-muted small mt-1">Category: <strong>{thread.category || "General Discussion"}</strong></div>
              <div className="text-muted small mt-1">Author Email: <strong>{thread.authorEmail || "Not available"}</strong></div>
              <div className="text-muted small mt-1">Posted: <strong>{thread.date ? new Date(thread.date).toLocaleString() : "-"}</strong></div>

              {thread.imageUrl ? (
                <img src={thread.imageUrl} alt={thread.title} className="w-100 rounded-3 border mt-3" style={{ maxHeight: 340, objectFit: "cover" }} />
              ) : null}

              <p className="text-muted mt-3 mb-2">{thread.desc}</p>

              <small className="text-muted d-block">{(thread.views || 0)} views · {(thread.replies || 0)} replies</small>
            </>
          )}
        </div>

        <h5 className="mb-3">Replies</h5>

        {replies.length === 0 ? (
          <div className="text-muted">No replies yet. Be the first to reply.</div>
        ) : (
          replies.map((r) => {
            const ownReply = canManageItem(user, r);
            const isEditingThisReply = editingReplyId === r.id;

            return (
              <div className="card p-3 mb-3 reply-card shadow-sm border-0" key={r.id}>
                <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                  <div>
                    <strong>{r.author || "User"}</strong>
                    <small className="text-muted d-block mt-1">Email: {r.authorEmail || "Not available"}</small>
                  </div>
                  {ownReply ? (
                    <div className="d-flex gap-2">
                      <button className="btn btn-sm btn-outline-primary" onClick={() => startEditingReply(r)}>Edit</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => removeReply(r)}>Delete</button>
                    </div>
                  ) : null}
                </div>

                {isEditingThisReply ? (
                  <>
                    <textarea className="form-control mt-3" rows="4" value={editingReplyText} onChange={(e) => setEditingReplyText(e.target.value)} />
                    <div className="d-flex gap-2 mt-3">
                      <button className="btn btn-primary btn-sm" onClick={saveEditedReply} disabled={savingReply}>{savingReply ? "Saving..." : "Save Reply"}</button>
                      <button className="btn btn-outline-secondary btn-sm" onClick={() => { setEditingReplyId(""); setEditingReplyText(""); }} disabled={savingReply}>Cancel</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="m-0 mt-2">{r.text}</p>
                    <small className="text-muted d-block mt-2">{r.date ? new Date(r.date).toLocaleString() : ""}</small>
                  </>
                )}
              </div>
            );
          })
        )}

        <div className="card p-4 mt-4 shadow-sm border-0">
          <h6 className="fw-bold mb-2">Add Your Reply</h6>

          <textarea className="form-control mb-3" rows="4" placeholder="Write your reply..." value={replyText} onChange={(e) => setReplyText(e.target.value)} />

          <button className="btn btn-primary" onClick={onPostReply} disabled={posting}>{posting ? "Posting..." : "Post Reply"}</button>

          {!user && <div className="text-muted small mt-2">You must sign in to post a reply.</div>}
        </div>
      </div>
    </div>
  );
}
