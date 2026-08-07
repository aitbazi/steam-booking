# STEAM Booking Static Project

This is the real static project version.

It uses:

- HTML
- CSS
- JavaScript
- Supabase Auth and database
- Local images
- Local GLB 3D model
- Local MP4 hero background video

## Pages

```text
index.html          Public approved schedule
rezervacija.html    Teacher sign in/sign up and booking form
staff.html          Staff booking approval dashboard
```

## Upload To Hostinger

This version is for direct HTML/CSS/JS hosting in the domain root. Upload the files directly to:

```text
public_html/
```

Then the URLs are:

```text
https://stemlt.com/
https://stemlt.com/rezervacija.html
https://stemlt.com/staff.html
```

In WordPress, make buttons/menu links point to those URLs.

## Supabase Redirect URL

In Supabase:

```text
Authentication -> URL Configuration
```

Add:

```text
https://stemlt.com/*
```

Set the Site URL to:

```text
https://stemlt.com/
```

This version uses Supabase email/password Auth only. Google and Microsoft OAuth are not needed for the free setup.
The password reset email also returns to `rezervacija.html`, so keep the wildcard redirect URL above.

## Main Files To Edit

```text
assets/css/base.css
assets/js/config.js
assets/js/api.js
assets/js/public.js
assets/js/booking.js
assets/js/staff.js
```

## Assets

```text
assets/images/
assets/models/steam-3d.glb
assets/videos/hero-background.mp4
```

The video version can be large on mobile because `hero-background.mp4` is about 82 MB. If loading feels slow, replace that file with a compressed MP4 using the same filename.
