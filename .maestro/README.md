# Maestro flows

End-to-end checks on a development or preview build (`pk.stonemarket.app`) that talks to a TEST API —
the flows create real inquiries and drafts. Never run them against production.

```
maestro test .maestro/buyer-sign-in-inquiry.yaml -e SM_BUYER_PHONE=03001234567 -e SM_BUYER_PASSWORD=...
maestro test .maestro/seller-draft-listing.yaml  -e SM_SELLER_PHONE=03007654321 -e SM_SELLER_PASSWORD=...
```

The accounts must exist on the test API (the seller one verified, with the stone line). Credentials are
passed on the command line only — never write them into a flow file.

These flows were written from the screen code and have not been run on a device yet; expect to adjust a
selector or two on the first run.
