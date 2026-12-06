# Custom functions

Lijst van CF's in deze map. Voor de functies met een bijbehorend `.txt`-bestand bevat dat bestand de
volledige implementatie en header (Purpose/Returns/Parameters/Author/Version/Updated/Remarks/Changelog). Zie
`../FileMaker Script Error Handling Specification.md` voor het volledige ontwerp.

De canonieke, gepaarde `.fmfn`- en `.xml`-bronbestanden voor `Trace.Init` en `Trace.Get` staan in
`agent/custom_functions/` (zie `agent/custom_functions/INDEX.md`). Gebruik en wijzig die bestanden voor
deze twee functies; aparte `.txt`-kopieën worden niet bijgehouden.

## Actueel (conform de spec)

```text
FMError.Set                  Legt Get ( LastError )-info vast, zet $_FMError en retourneert de errorcode.
FMError.Get                  Geeft het JSON-object uit $_FMError terug.
FMError.GetCode              Geeft de FileMaker-errorcode terug.
FMError.Clear                Wist $_FMError.
FMError.SetCompleteError     Legt de native error vast en maakt bij een fout een compleet $_error-object.
ShortId ( lengthId )         Genereert een kort, leesbaar, willekeurig ID.
JSON.IsValid ( json )        Is json niet-leeg en geldige JSON? (bestaat live, geen los .txt hier)

Trace.Init                   Bouwt/vervolgt het traceobject; zet $_trace (bron: `agent/custom_functions/trace-init/`).
Trace.Get                    Geeft $_trace terug (bron: `agent/custom_functions/trace-get/`).
Trace.ScriptEnd              Voegt eindtijd, sessie-ID en environment toe aan de trace voor PSOS-logging (bron: `agent/custom_functions/trace-script-end/`).

Environment.Get              Geeft de execution environment terug.
RecordContext.Get            Geeft de found set/record-context terug.

Error.Make ( code ; message ; userMessage ; context )
                              Bouwt het volledige log-ready error-object; logt non-empty data van de meest
                              recente child-response als childResponseData; zet $_error.
Error.Get                    Geeft $_error terug.
Error.GetID                  Geeft de errorID van $_error terug (`Error.GetID.txt` + paste-ready XML).
Error.GetCode                Geeft de application errorcode van $_error terug (`Error.GetCode.txt` + paste-ready XML).
Error.GetUserMessage         Geeft de userMessage van $_error terug (`Error.GetUserMessage.txt` + paste-ready XML).

Param.Make ( payload )       Bouwt het childparameter als envelope met afzonderlijke payload- en
                              trace-waarden; ondersteunt JSON en platte tekst; zet $_child_params.
Param.Payload                Geeft de business-payloadwaarde van het huidige scriptparameter terug;
                              zet $_paramPayload.

Zie `Param.Tests.md` voor paste-ready FileMaker-berekeningen en een volledige testmatrix.

Response.Make ( data )       Bouwt de response envelope uit data en $_error.
Response.Capture             Leest Get ( ScriptResult ), zet en retourneert $_child_result (geldige JSON,
                              anders "{}").
Response.Get                 Geeft $_child_result terug (leeg object bij lege/ongeldige data).
Response.IsOK                Was de laatste child-response ok?
Response.GetData             Data-deel van de laatste child-response.
Response.GetError            Error-deel van de laatste child-response.
Response.GetErrorCode        code van de fout in de laatste child-response.
Response.GetErrorMessage     message van de fout in de laatste child-response.
Response.GetErrorUserMessage userMessage van de fout in de laatste child-response.
```

## Sanitized error creation

Use [Error.Safe](../../../agent/custom_functions/error-safe/error-safe.fmfn) instead of Error.Make when parameters or child data contain secrets. It takes the four Error.Make arguments followed by safeParameter and safeChildResponseData. Hashing is caller-owned. Clipboard XML export is pending actual FileMaker creation. Update Error.Get from Error.Get.txt too: absence must return empty text for Response.Make success.
