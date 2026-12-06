export async function requestJson<ResponseData>(
  url: string,
  options?: RequestInit,
): Promise<ResponseData> {
  const response = await fetch(url, options);
  const data = (await response.json()) as { error?: string };
  if (!response.ok)
    throw Error(data.error || "Something went wrong. Please try again.");
  return data as ResponseData;
}
