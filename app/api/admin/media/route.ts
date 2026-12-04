import { connection } from "next/server";

import { ApiError, apiErrorResponse } from "@/lib/api-error";
import { requirePermission } from "@/lib/auth";
import { getCloudinary } from "@/lib/cloudinary";

export async function POST(request: Request) {
  await connection();
  try {
    try {
      await requirePermission("news.create");
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 403) throw error;
      await requirePermission("news.edit");
    }
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new ApiError("A file is required.", 400);
    }
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      throw new ApiError("Only JPEG, PNG, WebP, and GIF images are supported.", 400);
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new ApiError("The image must be 10 MB or smaller.", 400);
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const cloudinary = getCloudinary();
    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "code-biruni/news", resource_type: "image" },
        (error, upload) => {
          if (error || !upload) reject(error ?? new Error("Upload failed."));
          else resolve(upload as unknown as { secure_url: string });
        },
      );
      stream.end(bytes);
    });
    return Response.json({ url: result.secure_url });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
