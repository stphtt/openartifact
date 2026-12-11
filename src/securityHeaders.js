/**
* Headers every page of the app carries. Static files get them from `public/_headers` (the `/*`
* rule); responses the Worker builds itself do not, because `_headers` never applies to Worker
* output. Keep this list and that rule the same.
*/
var SECURITY_HEADERS = {
	"content-security-policy": "frame-ancestors 'none'",
	"x-content-type-options": "nosniff",
	"referrer-policy": "strict-origin-when-cross-origin"
};

export { SECURITY_HEADERS };
