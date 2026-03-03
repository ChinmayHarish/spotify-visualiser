export interface TrackData {
  coverUrl: string;
  externalUrl: string;
  previewUrl: string | null;
  trackName: string;
  artistName: string;
  uri: string;
}

export async function get30NewReleaseCovers(): Promise<TrackData[]> {
  const token = (window as any).SPOTIFY_TOKEN || "";

  const res = await fetch("https://api.spotify.com/v1/me/top/tracks?limit=50&time_range=short_term", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    console.error("Spotify API Error", await res.text());
    return [];
  }

  const data = await res.json();

  const trackData: TrackData[] = data.items.map((track: any) => ({
    coverUrl: track.album.images[0]?.url ?? "",
    externalUrl: track.external_urls.spotify,
    previewUrl: track.preview_url ?? null,
    trackName: track.name,
    artistName: track.artists.map((a: any) => a.name).join(", "),
    uri: track.uri,
  }));

  return trackData;
}
