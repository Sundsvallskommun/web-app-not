/** The id at the end of a Location header such as `.../errands/{errandId}/notes/{id}`, which SupportManagement answers a create with. */
export const idFromLocation = (location: string | undefined): string | undefined => {
  if (!location) {
    return undefined;
  }
  const lastSegment = new URL(location, 'http://unused').pathname.split('/').findLast(Boolean);
  return lastSegment ? decodeURIComponent(lastSegment) : undefined;
};
