// Redaction helpers: decide what each viewer may see. Private data (privateDetails, contacts) is never sent to claimants.
export function itemView(item, viewer, { revealContact = false, hidePrivate = false } = {}) {
  const own = !hidePrivate && viewer && (item.ownerId === viewer.id || viewer.role === 'admin');
  const v = {
    id: item.id, type: item.type, name: item.name, category: item.category, description: item.description,
    imageUrl: item.imageUrl, occurredAt: item.occurredAt, locationName: item.locationName, lat: item.lat, lng: item.lng,
    status: item.status, createdAt: item.createdAt, aiSummary: item.aiAnalysis?.summary || '', aiSource: item.aiAnalysis?.source || '',
    isMine: item.ownerId === viewer?.id,
  };
  if (own) { v.privateDetails = item.privateDetails || ''; v.aiAnalysis = item.aiAnalysis; }
  if (own || revealContact) { v.contactEmail = item.contactEmail; v.contactPhone = item.contactPhone || ''; }
  return v;
}
