import { connection } from "next/server";

import { ApiError, apiErrorResponse } from "@/lib/api-error";
import { getCloudinary } from "@/lib/cloudinary";
import {
  consumeSubmissionRateLimit,
  getClientAddress,
} from "@/lib/submissions/rate-limit";

const maximumImageSize = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const expectedHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !expectedHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost.toLowerCase();
  } catch {
    return false;
  }
}

function verifyImageSignature(bytes: Buffer, mimeType: string): boolean {
  if (mimeType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

export async function POST(request: Request) {
  await connection();
  try {
    if (!isSameOrigin(request)) {
      throw new ApiError("Uploads must be submitted from this site.", 403);
    }
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength > maximumImageSize + 256 * 1024) {
      throw new ApiError("Image size must be no more than 5 MB.", 400);
    }
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new ApiError("An image file is required.", 400);
    if (!allowedTypes.has(file.type)) {
      throw new ApiError("Only JPEG, PNG, and WebP images are supported.", 400);
    }
    if (file.size < 1 || file.size > maximumImageSize) {
      throw new ApiError("Image size must be no more than 5 MB.", 400);
    }

    const address = getClientAddress(request.headers);
    await consumeSubmissionRateLimit({
      scope: "submission-upload-ip",
      value: address,
      maximum: 10,
      windowMs: 60 * 60 * 1000,
    });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!verifyImageSignature(bytes, file.type)) {
      throw new ApiError("The uploaded file does not match an allowed image type.", 400);
    }

    const cloudinary = getCloudinary();
    const uploaded = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "code-biruni/submissions",
          resource_type: "image",
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
          max_file_size: maximumImageSize,
        },
        (error, result) => {
          if (error || !result) reject(error ?? new Error("Cloudinary upload failed."));
          else resolve(result);
        },
      );
      stream.end(bytes);
    });
    return Response.json({ url: uploaded.secure_url });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
