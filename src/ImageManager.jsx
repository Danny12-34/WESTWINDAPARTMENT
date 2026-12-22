import React, { useEffect, useState } from "react";
import { Film, ImagePlus, Pencil, Trash2, Upload, X } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const categories = [
  { id: "slides", label: "Slides" },
  { id: "content", label: "Content" },
  { id: "logo", label: "Logo" },
];
const videoCategories = categories.filter((category) => category.id !== "logo");
const imageTypes = "image/jpeg,image/png,image/webp,image/gif";
const videoTypes = "video/mp4,video/webm,video/ogg,video/quicktime";
const maxImageSize = 5 * 1024 * 1024;
const maxVideoSize = 100 * 1024 * 1024;

async function readResponse(response, fallback) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || fallback);
  return data;
}

function ImageManager({ onClose, isPage = false }) {
  const [mediaType, setMediaType] = useState("image");
  const [category, setCategory] = useState("slides");
  const [media, setMedia] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editFile, setEditFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const resource = mediaType === "video" ? "videos" : "images";
  const visibleCategories = mediaType === "video" ? videoCategories : categories;
  const fileTypes = mediaType === "video" ? videoTypes : imageTypes;
  const maxFileSize = mediaType === "video" ? maxVideoSize : maxImageSize;
  const mediaLabel = mediaType === "video" ? "video" : "image";
  const idField = mediaType === "video" ? "video_id" : "photo_id";
  const nameField = mediaType === "video" ? "video_name" : "photo_name";

  async function loadMedia() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/${resource}/${category}`, {
        credentials: "include",
        cache: "no-store",
      });
      const items = await readResponse(response, `Could not load ${resource}.`);
      setMedia(items.map((item) => ({
        id: item[idField],
        name: item[nameField],
        description: item.description,
        mime_type: item.mime_type,
        file_size: item.file_size,
      })));
    } catch (loadError) {
      setError(loadError.message || `Could not load ${resource}.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMedia();
  }, [mediaType, category]);

  function resetEditing() {
    setEditingId(null);
    setEditName("");
    setEditDescription("");
    setEditFile(null);
  }

  function handleMediaTypeChange(type) {
    setMediaType(type);
    setCategory("slides");
    resetEditing();
    setFile(null);
    setName("");
    setDescription("");
  }

  function handleFileChange(selectedFile, isEdit = false) {
    if (selectedFile && selectedFile.size > maxFileSize) {
      setError(`${mediaLabel === "video" ? "Video" : "Image"} must be ${mediaType === "video" ? "100 MB" : "5 MB"} or smaller.`);
      if (isEdit) setEditFile(null);
      else setFile(null);
      return;
    }
    setError("");
    if (isEdit) {
      setEditFile(selectedFile);
    } else {
      setFile(selectedFile);
      if (selectedFile && !name) setName(selectedFile.name);
    }
  }

  async function uploadMedia(event) {
    event.preventDefault();
    if (!file) return;
    const formElement = event.currentTarget;
    setSaving(true);
    setError("");
    try {
      const params = new URLSearchParams({
        name: name.trim() || file.name,
        description: description.trim(),
      });
      const response = await fetch(`${API_URL}/${resource}/${category}?${params}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": file.type },
        body: file,
      });
      await readResponse(response, `Could not upload ${mediaLabel}.`);
      setName("");
      setDescription("");
      setFile(null);
      formElement.reset();
      await loadMedia();
    } catch (uploadError) {
      setError(uploadError.message || `Could not upload ${mediaLabel}.`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteMedia(item) {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    setError("");
    try {
      const response = await fetch(`${API_URL}/${resource}/${category}/${item.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      await readResponse(response, `Could not delete ${mediaLabel}.`);
      await loadMedia();
    } catch (deleteError) {
      setError(deleteError.message || `Could not delete ${mediaLabel}.`);
    }
  }

  function startEditing(item) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditDescription(item.description || "");
    setEditFile(null);
    setError("");
  }

  async function saveMedia(item) {
    setSaving(true);
    setError("");
    try {
      const params = new URLSearchParams({
        name: editName.trim(),
        description: editDescription.trim(),
      });
      const response = await fetch(`${API_URL}/${resource}/${category}/${item.id}?${params}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": editFile ? editFile.type : "application/json" },
        body: editFile || JSON.stringify({ name: editName, description: editDescription }),
      });
      await readResponse(response, `Could not update ${mediaLabel}.`);
      resetEditing();
      await loadMedia();
    } catch (saveError) {
      setError(saveError.message || `Could not update ${mediaLabel}.`);
    } finally {
      setSaving(false);
    }
  }

  function formatFileSize(fileSize) {
    const bytes = Number(fileSize) || 0;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function mediaUrl(item) {
    return `${API_URL}/${resource}/${category}/${item.id}/file`;
  }

  return (
    <div
      className={isPage ? "media-page-shell" : "modal-backdrop media-backdrop"}
      onMouseDown={!isPage ? (event) => {
        if (event.target === event.currentTarget) onClose();
      } : undefined}
    >
      <section
        className={`modal media-modal${isPage ? " media-page-modal" : ""}`}
        role={isPage ? undefined : "dialog"}
        aria-modal={isPage ? undefined : "true"}
        aria-labelledby="media-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-kicker">PROPERTY ASSETS</span>
            <h2 id="media-title">Media library</h2>
            <p>Upload and organize property images and videos.</p>
          </div>
          {!isPage && (
            <button className="icon-button close-modal" onClick={onClose} aria-label="Close media library">
              <X size={19} />
            </button>
          )}
        </div>

        <div className="media-tabs" aria-label="Media type">
          <button type="button" className={`media-tab ${mediaType === "image" ? "media-tab-active" : ""}`} aria-pressed={mediaType === "image"} onClick={() => handleMediaTypeChange("image")}>
            Images
          </button>
          <button type="button" className={`media-tab ${mediaType === "video" ? "media-tab-active" : ""}`} aria-pressed={mediaType === "video"} onClick={() => handleMediaTypeChange("video")}>
            Videos
          </button>
        </div>

        <div className="media-tabs media-category-tabs" aria-label={`${mediaLabel} categories`}>
          {visibleCategories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`media-tab ${category === item.id ? "media-tab-active" : ""}`}
              aria-pressed={category === item.id}
              onClick={() => {
                setCategory(item.id);
                resetEditing();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form className="media-upload" onSubmit={uploadMedia}>
          <label className="form-field">
            <span>Choose a {mediaLabel} <i>*</i></span>
            <input
              type="file"
              accept={fileTypes}
              required
              onChange={(event) => handleFileChange(event.target.files?.[0] || null)}
            />
            <small>
              {mediaType === "video"
                ? "MP4, WebM, Ogg, or QuickTime; up to 100 MB."
                : "JPEG, PNG, WebP, or GIF; up to 5 MB."}
            </small>
          </label>
          <div className="media-form-fields">
            <label className="form-field">
              <span>{mediaType === "video" ? "Video" : "Photo"} name <i>*</i></span>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength="255" required />
            </label>
            <label className="form-field">
              <span>Description</span>
              <input value={description} onChange={(event) => setDescription(event.target.value)} maxLength="1000" />
            </label>
          </div>
          <button type="submit" className="primary-button media-upload-button" disabled={saving || !file}>
            <Upload size={16} /> {saving ? "Uploading..." : `Upload ${mediaLabel}`}
          </button>
        </form>

        {error && <div className="alert modal-error" role="alert">{error}</div>}

        <div className="media-table-wrap" aria-live="polite">
          {loading ? (
            <div className="empty-state"><div className="spinner" />Loading {resource}...</div>
          ) : media.length ? (
            <table className="media-table">
              <thead>
                <tr>
                  <th>{mediaType === "video" ? "VIDEO ID" : "PHOTO ID"}</th><th>PREVIEW</th>
                  <th>{mediaType === "video" ? "VIDEO NAME" : "PHOTO NAME"}</th>
                  <th>DESCRIPTION</th><th>FILE TYPE / SIZE</th><th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {media.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <tr key={item.id}>
                      <td className="media-id">#{item.id}</td>
                      <td>
                        {mediaType === "video" ? (
                          <video className="media-thumbnail media-video-thumbnail" src={mediaUrl(item)} controls preload="metadata" />
                        ) : (
                          <img className="media-thumbnail" src={mediaUrl(item)} alt={item.description || item.name} />
                        )}
                        {isEditing && (
                          <label className="media-replace-file">
                            Replace {mediaLabel}
                            <input type="file" accept={fileTypes} onChange={(event) => handleFileChange(event.target.files?.[0] || null, true)} />
                          </label>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input className="media-edit-input" aria-label={`${mediaLabel} name`} maxLength="255" value={editName} onChange={(event) => setEditName(event.target.value)} />
                        ) : <strong>{item.name}</strong>}
                      </td>
                      <td>
                        {isEditing ? (
                          <input className="media-edit-input" aria-label="Description" maxLength="1000" value={editDescription} onChange={(event) => setEditDescription(event.target.value)} />
                        ) : <span>{item.description || "—"}</span>}
                      </td>
                      <td className="media-file-info"><span>{item.mime_type}</span><small>{formatFileSize(item.file_size)}</small></td>
                      <td>
                        <div className="media-actions">
                          {isEditing ? (
                            <>
                              <button type="button" className="media-action-save" onClick={() => saveMedia(item)} disabled={saving || !editName.trim()}>
                                {saving ? "Saving..." : "Save"}
                              </button>
                              <button type="button" className="media-action-cancel" onClick={resetEditing} disabled={saving}>Cancel</button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="media-action-edit" onClick={() => startEditing(item)}>
                                <Pencil size={13} /> Edit
                              </button>
                              <button type="button" className="media-action-delete" onClick={() => deleteMedia(item)}>
                                <Trash2 size={13} /> Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">{mediaType === "video" ? <Film size={22} /> : <ImagePlus size={22} />}</span>
              <strong>No {resource} in this category yet</strong>
              <span>Choose a {mediaLabel} above to add one.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default ImageManager;
