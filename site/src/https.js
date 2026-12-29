"use strict";

// GitHub can redirect the project URL to the inherited domain over HTTP.
if (location.protocol === "http:" && location.hostname === "blog.ignaciobrasca.com") {
  const secure = new URL(location.href);
  secure.protocol = "https:";
  location.replace(secure.href);
}
