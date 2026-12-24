"use client";

import { lazy, Suspense, useState, useEffect, type ReactNode } from "react";
/**
 * Dynamic tool component loader.
 *
 * `"use client"` is required because we use useState/useEffect
 * to dynamically import tool components at runtime.
 *
 * Instead of statically importing all components (which forces Next.js
 * to resolve EVERY component at build time), we store a map of
 * dynamic import functions and only call the one that is needed.
 *
 * This means broken components only fail when actually visited,
 * not at build time.
 */

// ---------------------------------------------------------------------------
// Type — each entry is a function that returns a dynamic import promise
// ---------------------------------------------------------------------------
type ComponentLoader = () => Promise<{ default: React.ComponentType<any> }>;

const componentLoaders: Record<string, ComponentLoader> = {
  "aes-des": () => import("@/components/tools/AesDesTool"),
  "audio-studio": () => import("@/components/tools/AudioStudioTool"),
  "file-toolbox": () => import("@/components/tools/FileToolboxTool"),
  "universal-converter": () => import("@/components/tools/UniversalConverterTool"),
  // ==================== P1/P2 aggregate workbenches ====================
  "content-studio": () => import("@/components/tools/ContentStudioTool"),
  "calculators": () => import("@/components/tools/CalculatorsTool"),
  "invoice-studio": () => import("@/components/tools/InvoiceStudioTool"),
  "design-studio": () => import("@/components/tools/DesignStudioTool"),
  "batch-image": () => import("@/components/tools/BatchImageTool"),
  "dev-playground": () => import("@/components/tools/DevPlaygroundTool"),
  "base32": () => import("@/components/tools/Base32Tool"),
  "base36": () => import("@/components/tools/Base36Tool"),
  "base58": () => import("@/components/tools/Base58Tool"),
  "base64": () => import("@/components/tools/Base64Tool"),
  "bcrypt": () => import("@/components/tools/BcryptTool"),
  "case-converter": () => import("@/components/tools/CaseConverterTool"),
  "coin-flip": () => import("@/components/tools/CoinFlipTool"),
  "countdown": () => import("@/components/tools/CountdownTool"),
  "counter": () => import("@/components/tools/CounterTool"),
  "cron": () => import("@/components/tools/CronTool"),
  "csv-studio": () => import("@/components/tools/CsvStudioTool"),
  "csv-json": () => import("@/components/tools/CsvJsonTool"),
  "diff": () => import("@/components/tools/DiffTool"),
  "file-viewer": () => import("@/components/tools/FileViewerTool"),
  "hash": () => import("@/components/tools/HashTool"),
  "html-escape": () => import("@/components/tools/HtmlEscapeTool"),
  "html-formatter": () => import("@/components/tools/HtmlFormatterTool"),
  "image-to-pixel": () => import("@/components/tools/ImageToPixelTool"),
  // ==================== Image Tools (New) ====================
  "image-upscale": () => import("@/components/tools/ImageUpscaleTool"),
  "ocr-text": () => import("@/components/tools/OCRTool"),
  "ai-image-editor": () => import("@/components/tools/AIImageEditorTool"),
  // ==================== Video ====================
  "video-compress": () => import("@/components/tools/VideoCompressTool"),
  "video-studio": () => import("@/components/tools/VideoStudioTool"),
  // ==================== 2026-09-22 补挂：组件早已存在但从未注册 ====================
  // json-validator / csv-to-tsv / change-csv-separator 本来就在本表里，
  // 缺的是 toolMeta 条目（已在 lib/tools.ts 补齐）；下面 4 个两处都缺。
  "ascii-art": () => import("@/components/tools/AsciiArtTool"),
  "barcode": () => import("@/components/tools/BarcodeTool"),
  "color-picker": () => import("@/components/tools/ColorPickerTool"),
  // 注意：components/tools/MarkdownTool.tsx 走 Monaco + react-markdown 实时预览
  "markdown": () => import("@/components/tools/MarkdownTool"),
  "image-change-opacity": () => import("@/components/tools/ChangeOpacityTool"),
  "image-create-transparent": () => import("@/components/tools/CreateTransparentTool"),
  "image-split": () => import("@/components/tools/SplitImageTool"),
  "ip-calc": () => import("@/components/tools/IpCalcTool"),
  "ip-radix": () => import("@/components/tools/IpRadixTool"),
  "json-studio": () => import("@/components/tools/JsonStudioTool"),
  "free-ai-api-finder": () => import("@/components/tools/FreeAiApiFinderTool"),
  "json-formatter": () => import("@/components/tools/JsonFormatterTool"),
  "jwt": () => import("@/components/tools/JwtDecoderTool"),
  "keyboard": () => import("@/components/tools/KeyboardTool"),
  "lorem-ipsum": () => import("@/components/tools/LoremIpsumTool"),
  "mermaid": () => import("@/components/tools/MermaidTool"),
  "pomodoro": () => import("@/components/tools/PomodoroTool"),
  "qrcode": () => import("@/components/tools/QRCodeGeneratorTool"),
  "radix-converter": () => import("@/components/tools/RadixConverterTool"),
  "roman-numeral": () => import("@/components/tools/RomanNumeralTool"),
  "random-group": () => import("@/components/tools/RandomGroupTool"),
  "random-string": () => import("@/components/tools/RandomStringGeneratorTool"),
  "regex": () => import("@/components/tools/RegexTool"),
  "scoreboard": () => import("@/components/tools/ScoreboardTool"),
  "sql-formatter": () => import("@/components/tools/SqlFormatterTool"),
  "stopwatch": () => import("@/components/tools/StopwatchTool"),
  "text-formatter": () => import("@/components/tools/TextFormatterTool"),
  "tts": () => import("@/components/tools/TtsTool"),
  "rot13": () => import("@/components/tools/Rot13Tool"),
  "slug-generator": () => import("@/components/tools/SlugGeneratorTool"),
  "string-randomize-case": () => import("@/components/tools/StringRandomizeCaseTool"),
  "quote": () => import("@/components/tools/QuoteTool"),
  "censor": () => import("@/components/tools/CensorTool"),
  "palindrome": () => import("@/components/tools/PalindromeTool"),
  "remove-duplicate-lines": () => import("@/components/tools/RemoveDuplicateLinesTool"),
  "string-rotate": () => import("@/components/tools/RotateTool"),
  "string-split": () => import("@/components/tools/SplitTool"),
  "string-join": () => import("@/components/tools/JoinTool"),
  "string-repeat": () => import("@/components/tools/RepeatTool"),
  "byte-converter": () => import("@/components/tools/ByteConverterTool"),
  "sum": () => import("@/components/tools/SumTool"),
  "random-port-generator": () => import("@/components/tools/RandomPortGeneratorTool"),
  "string-reverse": () => import("@/components/tools/StringReverseTool"),
  "string-statistic": () => import("@/components/tools/TextStatisticsTool"),
  "unicode": () => import("@/components/tools/UnicodeTool"),
  "url-encode": () => import("@/components/tools/UrlEncodeTool"),
  "user-agent": () => import("@/components/tools/UATool"),
  "uuid": () => import("@/components/tools/UuidTool"),
  "nanoid-generator": () => import("@/components/tools/NanoidGeneratorTool"),
  "ulid-generator": () => import("@/components/tools/UlidGeneratorTool"),
  "wheel": () => import("@/components/tools/WheelTool"),
  "yaml-formatter": () => import("@/components/tools/YamlFormatterTool"),
  // Non-standard file names:
  "create-gif": () => import("@/components/tools/create-gif-page").then(m => ({ default: m.CreateGifPage })),
  "find-duplicates": () => import("@/components/tools/find-duplicates-page").then(m => ({ default: m.FindDuplicatesPage })),

  // ==================== Time Tools ====================
  "unix-to-date": () => import("@/components/tools/UnixToDateTool"),
  "discord-timestamp": () => import("@/components/tools/DiscordTimestampTool"),
  "seconds-to-time": () => import("@/components/tools/SecondsToTimeTool"),
  "time-between-dates": () => import("@/components/tools/TimeBetweenDatesTool"),
  "cron-parser": () => import("@/components/tools/CrontabGuruTool"),
  "leap-year": () => import("@/components/tools/LeapYearTool"),

  // ==================== List Tools ====================
  "shuffle-lines": () => import("@/components/tools/ListShuffleTool"),
  "sort-lines": () => import("@/components/tools/ListSortTool"),
  "unique-lines": () => import("@/components/tools/ListUniqueTool"),

  // ==================== CSV Tools ====================
  "csv-to-json": () => import("@/components/tools/CsvToJsonTool"),

  // ==================== JSON Tools ====================
  "json-to-csv": () => import("@/components/tools/JsonToCsvTool"),

  // ==================== More Time Tools ====================
  "days-to-hours": () => import("@/components/tools/DaysToHoursTool"),
  "hours-to-days": () => import("@/components/tools/HoursToDaysTool"),
  "time-to-seconds": () => import("@/components/tools/TimeToSecondsTool"),
  "truncate-time": () => import("@/components/tools/TruncateClockTimeTool"),
  "time-to-decimal": () => import("@/components/tools/TimeToDecimalTool"),

  // ==================== More List Tools ====================
  "duplicate-lines": () => import("@/components/tools/ListDuplicateTool"),
  "find-popular": () => import("@/components/tools/FindMostPopularTool"),
  "reverse-lines": () => import("@/components/tools/ListReverseTool"),
  "rotate-lines": () => import("@/components/tools/ListRotateTool"),
  "wrap-lines": () => import("@/components/tools/ListWrapTool"),
  "truncate-lines": () => import("@/components/tools/ListTruncateTool"),
  "unwrap-lines": () => import("@/components/tools/ListUnwrapTool"),

  // ==================== XML Tools ====================
  "xml-beautifier": () => import("@/components/tools/XmlBeautifierTool"),
  "xml-validator": () => import("@/components/tools/XmlValidatorTool"),

  // ==================== More JSON Tools ====================
  "escape-json": () => import("@/components/tools/EscapeJsonTool"),
  "json-minify": () => import("@/components/tools/JsonMinifyTool"),
  "json-validator": () => import("@/components/tools/JsonValidatorTool"),

  // ==================== More CSV Tools ====================
  "csv-to-xml": () => import("@/components/tools/CsvToXmlTool"),
  "csv-to-tsv": () => import("@/components/tools/CsvToTsvTool"),
  "change-csv-separator": () => import("@/components/tools/ChangeCsvSeparatorTool"),
  "csv-to-yaml": () => import("@/components/tools/CsvToYamlTool"),
  "tsv-to-json": () => import("@/components/tools/TsvToJsonTool"),
  "transpose-csv": () => import("@/components/tools/TransposeCsvTool"),

  // ==================== More JSON Tools ====================
  "json-to-xml": () => import("@/components/tools/JsonToXmlTool"),
  "sort-json": () => import("@/components/tools/SortJsonTool"),
  "stringify-json": () => import("@/components/tools/StringifyJsonTool"),

  // ==================== CSV Tools (Batch 4) ====================
  "find-incomplete-csv": () => import("@/components/tools/FindIncompleteCsvTool"),
  "insert-csv-column": () => import("@/components/tools/InsertCsvColumnTool"),
  "swap-csv-columns": () => import("@/components/tools/SwapCsvColumnsTool"),

  // ==================== JSON Tools (Batch 4) ====================
  "json-comparison": () => import("@/components/tools/JsonComparisonTool"),

  // ==================== CSV Tools (Batch 5) ====================
  "csv-rows-to-columns": () => import("@/components/tools/CsvRowsToColumnsTool"),

  // ==================== List Tools (Batch 5) ====================
  "group-lines": () => import("@/components/tools/GroupLinesTool"),

  // ==================== String Tools (Batch 5) ====================
  "text-compare": () => import("@/components/tools/TextCompareTool"),

  // ==================== Number Tools (Batch 6) ====================
  "arithmetic-sequence": () => import("@/components/tools/ArithmeticSequenceTool"),
  "random-number-generator": () => import("@/components/tools/RandomNumberGeneratorTool"),

  // ==================== Utilities (Batch 6) ====================
  "password-generator": () => import("@/components/tools/PasswordGeneratorTool"),
  "password-strength": () => import("@/components/tools/PasswordStrengthTool"),

  // ==================== String Tools (Batch 6) ====================
  "text-replacer": () => import("@/components/tools/TextReplacerTool"),
  "morse-code": () => import("@/components/tools/MorseCodeTool"),

  // ==================== String Tools (Batch 7) ====================
  "extract-substring": () => import("@/components/tools/ExtractSubstringTool"),

  // ==================== String Tools (Batch 7) ====================
  "hidden-character-detector": () => import("@/components/tools/HiddenCharacterDetectorTool"),

  // ==================== Missing Tools (Batch 8) ====================
  "png-to-svg": () => import("@/components/tools/PngToSvgTool"),
  "randomize-case": () => import("@/components/tools/RandomizeCaseTool"),

  // ==================== Image Tools (Missing) ====================
  "image-resize": () => import("@/components/tools/ImageResizeTool"),
  "image-crop": () => import("@/components/tools/ImageCropTool"),
  "image-compress": () => import("@/components/tools/ImageCompressTool"),
  "image-convert": () => import("@/components/tools/ImageConvertTool"),
  "image-rotate": () => import("@/components/tools/ImageRotateTool"),

  // ==================== String Tools (Missing) ====================
  "string-uppercase": () => import("@/components/tools/UppercaseTool"),
  "string-truncate": () => import("@/components/tools/TruncateTool"),

  // ==================== More Missing Tools ====================
  "html-visual-editor": () => import("@/components/tools/HtmlVisualEditorTool"),
  "image-base64": () => import("@/components/tools/ImageBase64Tool"),
  "svg-editor": () => import("@/components/tools/SvgEditorTool"),
  "handwriting-animation": () => import("@/components/tools/handwriting-animation"),
  "handwriting-worksheet": () => import("@/components/tools/HandwritingWorksheetTool"),
  "typing-test": () => import("@/components/tools/TypingTestTool"),
  "signature-maker": () => import("@/components/tools/SignatureMakerTool"),
  "css-minifier": () => import("@/components/tools/CssMinifierTool"),
  "meta-tags-generator": () => import("@/components/tools/MetaTagsGeneratorTool"),
  "image-info": () => import("@/components/tools/ImageInfoTool"),

  "image-beautify-screenshots": () => import("@/components/tools/ImageBeautifyScreenshotsTool"),
  "image-border": () => import("@/components/tools/ImageBorderTool"),
  "image-color-adjust": () => import("@/components/tools/ImageColorAdjustTool"),
  "image-color-palette": () => import("@/components/tools/ImageColorPaletteTool"),
  "image-favicon": () => import("@/components/tools/ImageFaviconTool"),
  "image-generate-memes": () => import("@/components/tools/ImageGenerateMemesTool"),
  "image-passport-photo": () => import("@/components/tools/ImagePassportPhotoTool"),
  "id-photo": () => import("@/components/tools/IDPhoto/IDPhotoTool").then(m => ({ default: m.IDPhotoTool })),
  "remove-bg": () => import("@/components/tools/BackgroundRemovalTool"),
  "image-strip-metadata": () => import("@/components/tools/ImageStripMetadataTool"),
  "image-watermark": () => import("@/components/tools/ImageWatermarkTool"),
  "check-leap-years": () => import("@/components/tools/CheckLeapYearTool"),
  "pdf-tools": () => import("@/components/tools/PdfToolsTool"),
  "pdf-workbench": () => import("@/components/tools/PdfWorkbenchTool"),
  "regex-vis": () => import("@/components/tools/RegexVisTool"),
  // ==================== 2026-09-23 批次：剩余 14 个高价值纯前端缺口 ====================
  "curl-to-code": () => import("@/components/tools/CurlToCodeTool"),
  "gitignore-generator": () => import("@/components/tools/GitignoreGeneratorTool"),
  "http-status": () => import("@/components/tools/HttpStatusTool"),
  "unit-converter": () => import("@/components/tools/UnitConverterTool"),
  "color-contrast": () => import("@/components/tools/ColorContrastTool"),
  "percentage-calculator": () => import("@/components/tools/PercentageCalculatorTool"),
  "gradient-generator": () => import("@/components/tools/GradientGeneratorTool"),
  "timezone-converter": () => import("@/components/tools/TimezoneConverterTool"),
  "fake-data-generator": () => import("@/components/tools/FakeDataGeneratorTool"),
  "hmac-generator": () => import("@/components/tools/HmacGeneratorTool"),
  "jwt-generator": () => import("@/components/tools/JwtGeneratorTool"),
  "otp-generator": () => import("@/components/tools/OtpGeneratorTool"),
  "placeholder-generator": () => import("@/components/tools/PlaceholderGeneratorTool"),
  "qr-scanner": () => import("@/components/tools/QrScannerTool"),
  // ==================== InBrowser B1 (2026-12) ====================
  "date-age-calculator": () => import("@/components/tools/DateAgeCalculatorTool"),
  "scientific-calculator": () => import("@/components/tools/ScientificCalculatorTool"),
  "subtitle-converter": () => import("@/components/tools/SubtitleConverterTool"),
  "json-schema-validator": () => import("@/components/tools/JsonSchemaValidatorTool"),
  "json-to-typescript-zod": () => import("@/components/tools/JsonToTypescriptZodTool"),
  "json-ld-generator": () => import("@/components/tools/JsonLdGeneratorTool"),
  "utm-link-builder": () => import("@/components/tools/UtmLinkBuilderTool"),
  "color-converter": () => import("@/components/tools/ColorConverterTool"),
  "px-rem-em-converter": () => import("@/components/tools/PxRemEmConverterTool"),
  "text-encoding-converter": () => import("@/components/tools/TextEncodingConverterTool"),
  "extract-pdf-tables": () => import("@/components/tools/ExtractPdfTablesTool"),
  "pdf-to-markdown-converter": () => import("@/components/tools/PdfToMarkdownConverterTool"),
  "merge-csv-files": () => import("@/components/tools/MergeCsvFilesTool"),
  "join-csv-files": () => import("@/components/tools/JoinCsvFilesTool"),
  "json-repair": () => import("@/components/tools/JsonRepairTool"),
  "screen-recorder": () => import("@/components/tools/ScreenRecorderTool"),
  "webcam-test": () => import("@/components/tools/WebcamTestTool"),
  "email-validator": () => import("@/components/tools/EmailValidatorTool"),
  "tip-calculator": () => import("@/components/tools/TipCalculatorTool"),
  "photo-collage-maker": () => import("@/components/tools/PhotoCollageMakerTool"),
  // ==================== InBrowser B2 maths (2026-12) ====================
  "box-plot-maker": () => import("@/components/tools/BoxPlotMakerTool"),
  "histogram-maker": () => import("@/components/tools/HistogramMakerTool"),
  "number-line-generator": () => import("@/components/tools/NumberLineGeneratorTool"),
  "ab-test-significance-calculator": () => import("@/components/tools/AbTestSignificanceCalculatorTool"),
  "bmr-calculator": () => import("@/components/tools/BmrCalculatorTool"),
  "coffee-to-water-ratio-calculator": () => import("@/components/tools/CoffeeToWaterRatioCalculatorTool"),
  "concrete-calculator": () => import("@/components/tools/ConcreteCalculatorTool"),
  "final-grade-calculator": () => import("@/components/tools/FinalGradeCalculatorTool"),
  "fuel-economy-calculator": () => import("@/components/tools/FuelEconomyCalculatorTool"),
  "gpa-calculator": () => import("@/components/tools/GpaCalculatorTool"),
  "heart-rate-zone-calculator": () => import("@/components/tools/HeartRateZoneCalculatorTool"),
  "paint-calculator": () => import("@/components/tools/PaintCalculatorTool"),
  "recipe-scaler": () => import("@/components/tools/RecipeScalerTool"),
  "survey-sample-size-calculator": () => import("@/components/tools/SurveySampleSizeCalculatorTool"),
  "weighted-average-calculator": () => import("@/components/tools/WeightedAverageCalculatorTool"),
  "area-calculator": () => import("@/components/tools/AreaCalculatorTool"),
  "circle-calculator": () => import("@/components/tools/CircleCalculatorTool"),
  "linear-regression-calculator": () => import("@/components/tools/LinearRegressionCalculatorTool"),
  "linear-system-solver": () => import("@/components/tools/LinearSystemSolverTool"),
  "matrix-calculator": () => import("@/components/tools/MatrixCalculatorTool"),
  "quadratic-equation-solver": () => import("@/components/tools/QuadraticEquationSolverTool"),
  "ratio-calculator": () => import("@/components/tools/RatioCalculatorTool"),
  "right-triangle-calculator": () => import("@/components/tools/RightTriangleCalculatorTool"),
  "slope-calculator": () => import("@/components/tools/SlopeCalculatorTool"),
  "speed-distance-time-calculator": () => import("@/components/tools/SpeedDistanceTimeCalculatorTool"),
  "triangle-calculator": () => import("@/components/tools/TriangleCalculatorTool"),
  "volume-calculator": () => import("@/components/tools/VolumeCalculatorTool"),
  "chinese-uppercase-number-converter": () => import("@/components/tools/ChineseUppercaseNumberConverterTool"),
  "equation-editor": () => import("@/components/tools/EquationEditorTool"),
  "fraction-calculator": () => import("@/components/tools/FractionCalculatorTool"),
  "gcd-lcm-calculator": () => import("@/components/tools/GcdLcmCalculatorTool"),
  "latex-to-mathml-converter": () => import("@/components/tools/LatexToMathmlConverterTool"),
  "long-division-calculator": () => import("@/components/tools/LongDivisionCalculatorTool"),
  "permutation-combination-calculator": () => import("@/components/tools/PermutationCombinationCalculatorTool"),
  "prime-factorization-calculator": () => import("@/components/tools/PrimeFactorizationCalculatorTool"),
  "probability-distribution-calculator": () => import("@/components/tools/ProbabilityDistributionCalculatorTool"),
  "scientific-notation-converter": () => import("@/components/tools/ScientificNotationConverterTool"),
  "significant-figures-calculator": () => import("@/components/tools/SignificantFiguresCalculatorTool"),
  "standard-deviation-percentile-calculator": () => import("@/components/tools/StandardDeviationPercentileCalculatorTool"),
  "coordinate-plane-generator": () => import("@/components/tools/CoordinatePlaneGeneratorTool"),
  "dynamic-geometry": () => import("@/components/tools/DynamicGeometryTool"),
  "math-worksheet-generator": () => import("@/components/tools/MathWorksheetGeneratorTool"),
  "multiplication-chart": () => import("@/components/tools/MultiplicationChartTool"),
  "truth-table-generator": () => import("@/components/tools/TruthTableGeneratorTool"),
  "unit-circle": () => import("@/components/tools/UnitCircleTool"),
  // ==================== InBrowser B3 image (2026-12) ====================
  "apng-maker": () => import("@/components/tools/ApngMakerTool"),
  "apng-to-gif-converter": () => import("@/components/tools/ApngToGifConverterTool"),
  "gif-to-apng-converter": () => import("@/components/tools/GifToApngConverterTool"),
  "apng-compressor": () => import("@/components/tools/ApngCompressorTool"),
  "line-animated-sticker-checker": () => import("@/components/tools/LineAnimatedStickerCheckerTool"),
  "animated-webp-maker": () => import("@/components/tools/AnimatedWebpMakerTool"),
  "apng-to-animated-webp-converter": () => import("@/components/tools/ApngToAnimatedWebpConverterTool"),
  "animated-webp-to-apng-converter": () => import("@/components/tools/AnimatedWebpToApngConverterTool"),
  "animated-webp-to-gif-converter": () => import("@/components/tools/AnimatedWebpToGifConverterTool"),
  "gif-to-animated-webp-converter": () => import("@/components/tools/GifToAnimatedWebpConverterTool"),
  "svg-optimizer": () => import("@/components/tools/SvgOptimizerTool"),
  "svg-sprite-generator": () => import("@/components/tools/SvgSpriteGeneratorTool"),
  "svg-to-image-converter": () => import("@/components/tools/SvgToImageConverterTool"),
  "svg-to-react-converter": () => import("@/components/tools/SvgToReactConverterTool"),
  "batch-image-converter": () => import("@/components/tools/BatchImageConverterTool"),
  "camera": () => import("@/components/tools/CameraTool"),
  "image-combiner": () => import("@/components/tools/ImageCombinerTool"),
  "circle-image-cropper": () => import("@/components/tools/CircleImageCropperTool"),
  "quote-image-maker": () => import("@/components/tools/QuoteImageMakerTool"),
  "image-color-replacer": () => import("@/components/tools/ImageColorReplacerTool"),
  "image-sharpener": () => import("@/components/tools/ImageSharpenerTool"),
  "image-perspective-corrector": () => import("@/components/tools/ImagePerspectiveCorrectorTool"),
  "color-blindness-simulator": () => import("@/components/tools/ColorBlindnessSimulatorTool"),
  "image-redactor": () => import("@/components/tools/ImageRedactorTool"),
  "screenshot-stitcher": () => import("@/components/tools/ScreenshotStitcherTool"),
  "similar-photo-finder": () => import("@/components/tools/SimilarPhotoFinderTool"),
  "image-to-ascii-art": () => import("@/components/tools/ImageToAsciiArtTool"),
  "aspect-ratio-calculator": () => import("@/components/tools/AspectRatioCalculatorTool"),
  // ==================== InBrowser B4 web/text (2026-12) ====================
  "base16-decoder": () => import("@/components/tools/Base16DecoderTool"),
  "base16-encoder": () => import("@/components/tools/Base16EncoderTool"),
  "base85-decoder": () => import("@/components/tools/Base85DecoderTool"),
  "base85-encoder": () => import("@/components/tools/Base85EncoderTool"),
  "basic-auth-decoder": () => import("@/components/tools/BasicAuthDecoderTool"),
  "basic-auth-generator": () => import("@/components/tools/BasicAuthGeneratorTool"),
  "cookie-parser": () => import("@/components/tools/CookieParserTool"),
  "url-tracking-cleaner": () => import("@/components/tools/UrlTrackingCleanerTool"),
  "robots-txt-generator": () => import("@/components/tools/RobotsTxtGeneratorTool"),
  "sitemap-xml-generator": () => import("@/components/tools/SitemapXmlGeneratorTool"),
  "hreflang-checker": () => import("@/components/tools/HreflangCheckerTool"),
  // ==================== InBrowser B4 T17: password / validation (2026-12) ====================
  "argon2-hash-password": () => import("@/components/tools/Argon2HashPasswordTool"),
  "argon2-hash-password-verifier": () => import("@/components/tools/Argon2HashPasswordVerifierTool"),
  "pbkdf2-key-derivation": () => import("@/components/tools/Pbkdf2KeyDerivationTool"),
  "scrypt-key-derivation": () => import("@/components/tools/ScryptKeyDerivationTool"),
  "sri-hash-generator": () => import("@/components/tools/SriHashGeneratorTool"),
  "imei-validator": () => import("@/components/tools/ImeiValidatorTool"),
  "isbn-validator": () => import("@/components/tools/IsbnValidatorTool"),
  "prc-id-validator": () => import("@/components/tools/PrcIdValidatorTool"),
  "vin-validator": () => import("@/components/tools/VinValidatorTool"),
  "add-prefix-suffix": () => import("@/components/tools/AddPrefixSuffixTool"),
  "text-to-binary-converter": () => import("@/components/tools/TextToBinaryConverterTool"),
  // ==================== InBrowser B4 T18: colour / font / markup (2026-12) ====================
  "color-contrast-matrix": () => import("@/components/tools/ColorContrastMatrixTool"),
  "color-palette-generator": () => import("@/components/tools/ColorPaletteGeneratorTool"),
  "delta-e-2000-calculator": () => import("@/components/tools/DeltaE2000CalculatorTool"),
  "font-file-viewer": () => import("@/components/tools/FontFileViewerTool"),
  "font-glyph-checker": () => import("@/components/tools/FontGlyphCheckerTool"),
  "font-subset-generator": () => import("@/components/tools/FontSubsetGeneratorTool"),
  "font-to-woff2": () => import("@/components/tools/FontToWoff2Tool"),
  "html-to-png-converter": () => import("@/components/tools/HtmlToPngConverterTool"),
  "jwk-pem-converter": () => import("@/components/tools/JwkPemConverterTool"),
  "css-specificity-calculator": () => import("@/components/tools/CssSpecificityCalculatorTool"),
  "markdown-local-link-checker": () => import("@/components/tools/MarkdownLocalLinkCheckerTool"),
  // ==================== InBrowser B4 T19: i18n / text visuals (2026-12) ====================
  "chinese-text-converter": () => import("@/components/tools/ChineseTextConverterTool"),
  "chinese-text-formatter": () => import("@/components/tools/ChineseTextFormatterTool"),
  // ---- B7 network (batch 1): addressing, ports, MIME, IDN ----
  "cidrs-merger-excluder": () => import("@/components/tools/CidrsMergerExcluderTool"),
  "download-time-calculator": () => import("@/components/tools/DownloadTimeCalculatorTool"),
  "ipv6-address-to-mac-address-converter": () => import("@/components/tools/Ipv6AddressToMacTool"),
  "ipv6-ula-generator": () => import("@/components/tools/Ipv6UlaGeneratorTool"),
  "mac-to-ipv6-eui-64-converter": () => import("@/components/tools/MacToIpv6Eui64Tool"),
  "mime-type-lookup": () => import("@/components/tools/MimeTypeLookupTool"),
  "port-number-lookup": () => import("@/components/tools/PortNumberLookupTool"),
  "unicode-punycode-converter": () => import("@/components/tools/UnicodePunycodeTool"),
  "openapi-viewer": () => import("@/components/tools/OpenapiViewerTool"),
  "openapi-diff": () => import("@/components/tools/OpenapiDiffTool"),
  "openapi-to-typescript-converter": () => import("@/components/tools/OpenapiToTypescriptTool"),
  "code-screenshot-generator": () => import("@/components/tools/CodeScreenshotTool"),
  // ---- B3 batch 60: image to pdf and heic to jpg/png ----
  "image-to-pdf": () => import("@/components/tools/ImageToPdfTool"),
  "heic-to-jpg": () => import("@/components/tools/HeicToJpgTool"),
  "heic-to-png": () => import("@/components/tools/HeicToPngTool"),
  // ---- B3 batch 59: abc and musicxml to image and pdf ----
  "abc-notation-to-image-converter": () => import("@/components/tools/AbcNotationToImageConverterTool"),
  "abc-notation-to-pdf-converter": () => import("@/components/tools/AbcNotationToPdfConverterTool"),
  "musicxml-to-image-converter": () => import("@/components/tools/MusicxmlToImageConverterTool"),
  "musicxml-to-pdf-converter": () => import("@/components/tools/MusicxmlToPdfConverterTool"),
  // ---- B3 batch 58: image to excel, lut preview, textgrid editor ----
  "image-to-excel-converter": () => import("@/components/tools/ImageToExcelConverterTool"),
  "lut-preview": () => import("@/components/tools/LutPreviewTool"),
  "textgrid-editor": () => import("@/components/tools/TextgridEditorTool"),
  // ---- B8 batch 57: room modes, bip39 mnemonic, bin cue to iso, mdf to iso, tldr ----
  "room-mode-calculator": () => import("@/components/tools/RoomModeCalculatorTool"),
  "bip39-mnemonic-generator": () => import("@/components/tools/Bip39MnemonicGeneratorTool"),
  "bin-cue-to-iso-converter": () => import("@/components/tools/BinCueToIsoConverterTool"),
  "mdf-to-iso-converter": () => import("@/components/tools/MdfToIsoConverterTool"),
  "tldr": () => import("@/components/tools/TldrTool"),
  // ---- B3 batch 56: cross stitch, fuse beads, knit chart, plot digitizer ----
  "cross-stitch-pattern-maker": () => import("@/components/tools/CrossStitchPatternMakerTool"),
  "fuse-bead-pattern-maker": () => import("@/components/tools/FuseBeadPatternMakerTool"),
  "knitting-crochet-chart-maker": () => import("@/components/tools/KnittingCrochetChartMakerTool"),
  "plot-digitizer": () => import("@/components/tools/PlotDigitizerTool"),
  // ---- B10 batch 55: screenshot redactor, contact sheet, quilt layout, figure panels ----
  "screenshot-redactor": () => import("@/components/tools/ScreenshotRedactorTool"),
  "photo-contact-sheet-generator": () => import("@/components/tools/PhotoContactSheetTool"),
  "quilt-layout-designer": () => import("@/components/tools/QuiltLayoutDesignerTool"),
  "scientific-figure-panel-maker": () => import("@/components/tools/ScientificFigurePanelMakerTool"),
  // ---- B10 batch 54: ofx to excel, excel to ofx, depth of field, online protractor, image histogram ----
  "ofx-to-excel": () => import("@/components/tools/OfxToExcelTool"),
  "excel-to-ofx-converter": () => import("@/components/tools/ExcelToOfxTool"),
  "depth-of-field-simulator": () => import("@/components/tools/DepthOfFieldTool"),
  "online-protractor": () => import("@/components/tools/OnlineProtractorTool"),
  "image-histogram": () => import("@/components/tools/ImageHistogramTool"),
  // ---- B10 batch 53: radio timecode, payout reconciliation, debt to income, csv to sqlite, exposure triangle, focal length ----
  "radio-timecode": () => import("@/components/tools/RadioTimecodeTool"),
  "stripe-payout-reconciliation": () => import("@/components/tools/StripePayoutReconciliationTool"),
  "debt-to-income-ratio-calculator": () => import("@/components/tools/DebtToIncomeCalculatorTool"),
  "csv-excel-to-sqlite": () => import("@/components/tools/CsvToSqliteTool"),
  "exposure-triangle-practice": () => import("@/components/tools/ExposureTriangleTool"),
  "focal-length-simulator": () => import("@/components/tools/FocalLengthTool"),
  // ---- B10 batch 52: lunar calendar, online clock, online alarm, weekly schedule, habit tracker, shift roster ----
  "chinese-lunar-calendar-converter": () => import("@/components/tools/ChineseLunarCalendarTool"),
  "online-clock": () => import("@/components/tools/OnlineClockTool"),
  "online-alarm-clock": () => import("@/components/tools/OnlineAlarmClockTool"),
  "printable-weekly-schedule": () => import("@/components/tools/PrintableWeeklyScheduleTool"),
  "habit-tracker": () => import("@/components/tools/HabitTrackerTool"),
  "rotating-shift-schedule-generator": () => import("@/components/tools/RotatingShiftScheduleTool"),
  // ---- B10 batch 51: group expenses, debt payoff, stock profit, rental yield, meeting planner, printable calendar ----
  "group-expense-calculator": () => import("@/components/tools/GroupExpenseCalculatorTool"),
  "debt-payoff-calculator": () => import("@/components/tools/DebtPayoffCalculatorTool"),
  "stock-profit-calculator": () => import("@/components/tools/StockProfitCalculatorTool"),
  "rental-yield-calculator": () => import("@/components/tools/RentalYieldCalculatorTool"),
  "meeting-time-planner": () => import("@/components/tools/MeetingTimePlannerTool"),
  "printable-monthly-calendar": () => import("@/components/tools/PrintableMonthlyCalendarTool"),
  // ---- B10 batch 50: loan comparison, loan payoff, retirement, monthly budget, net worth ----
  "loan-comparison-calculator": () => import("@/components/tools/LoanComparisonCalculatorTool"),
  "loan-payoff-calculator": () => import("@/components/tools/LoanPayoffCalculatorTool"),
  "retirement-calculator": () => import("@/components/tools/RetirementCalculatorTool"),
  "monthly-budget-calculator": () => import("@/components/tools/MonthlyBudgetCalculatorTool"),
  "net-worth-calculator": () => import("@/components/tools/NetWorthCalculatorTool"),
  // ---- B10 batch 49: bill split, depreciation, electricity, fuel, savings goal, unit price ----
  "bill-splitter": () => import("@/components/tools/BillSplitterTool"),
  "depreciation-calculator": () => import("@/components/tools/DepreciationCalculatorTool"),
  "electricity-cost-calculator": () => import("@/components/tools/ElectricityCostCalculatorTool"),
  "fuel-cost-calculator": () => import("@/components/tools/FuelCostCalculatorTool"),
  "savings-goal-calculator": () => import("@/components/tools/SavingsGoalCalculatorTool"),
  "unit-price-calculator": () => import("@/components/tools/UnitPriceCalculatorTool"),
  // ---- B10 batch 48: iso week, work hours, world clock, playback speed, running pace ----
  "iso-week-number-calculator": () => import("@/components/tools/IsoWeekNumberCalculatorTool"),
  "work-hours-calculator": () => import("@/components/tools/WorkHoursCalculatorTool"),
  "world-clock": () => import("@/components/tools/WorldClockTool"),
  "playback-speed-calculator": () => import("@/components/tools/PlaybackSpeedCalculatorTool"),
  "running-pace-calculator": () => import("@/components/tools/RunningPaceCalculatorTool"),
  // ---- B10 batch 47: amortization, auto loan, irr, npv, hourly to salary ----
  "loan-amortization-calculator": () => import("@/components/tools/LoanAmortizationCalculatorTool"),
  "auto-loan-calculator": () => import("@/components/tools/AutoLoanCalculatorTool"),
  "irr-calculator": () => import("@/components/tools/IrrCalculatorTool"),
  "npv-calculator": () => import("@/components/tools/NpvCalculatorTool"),
  "hourly-to-salary-calculator": () => import("@/components/tools/HourlyToSalaryCalculatorTool"),
  // ---- B10 batch 46: iban, bic, card, eu vat validators ----
  "iban-validator": () => import("@/components/tools/IbanValidatorTool"),
  "bic-swift-validator": () => import("@/components/tools/BicValidatorTool"),
  "credit-card-validator": () => import("@/components/tools/CreditCardValidatorTool"),
  "eu-vat-number-validator": () => import("@/components/tools/EuVatValidatorTool"),
  // ---- B10 batch 45: ics viewer/converter/merger, event generator, rrule tester ----
  "ics-calendar-viewer": () => import("@/components/tools/IcsCalendarViewerTool"),
  "ics-csv-converter": () => import("@/components/tools/IcsCsvConverterTool"),
  "ics-merger": () => import("@/components/tools/IcsMergerTool"),
  "ical-event-generator": () => import("@/components/tools/IcalEventGeneratorTool"),
  "rrule-tester": () => import("@/components/tools/RruleTesterTool"),
  // ---- B9 batch 44: compare excel workbooks, workbook splitter ----
  "compare-excel-workbooks": () => import("@/components/tools/CompareExcelWorkbooksTool"),
  "excel-workbook-splitter": () => import("@/components/tools/ExcelWorkbookSplitterTool"),
  // ---- B9 batch 43: dc circuit lab, logic simulator ----
  "dc-circuit-lab": () => import("@/components/tools/DcCircuitLabTool"),
  "logic-circuit-simulator": () => import("@/components/tools/LogicCircuitSimulatorTool"),
  // ---- B9 batch 42: sbom diff, license report, translation checker, op-amp, bode ----
  "sbom-diff": () => import("@/components/tools/SbomDiffTool"),
  "sbom-license-report": () => import("@/components/tools/SbomLicenseReportTool"),
  "xliff-po-translation-checker": () => import("@/components/tools/XliffPoTranslationCheckerTool"),
  "op-amp-gain-calculator": () => import("@/components/tools/OpAmpGainCalculatorTool"),
  "rc-rlc-bode-plot": () => import("@/components/tools/RcRlcBodePlotTool"),
  // ---- B9 batch 41: sqlite to sql, provisioning profile, ipa metadata ----
  "sqlite-to-sql": () => import("@/components/tools/SqliteToSqlTool"),
  "ios-provisioning-profile-viewer": () => import("@/components/tools/IosProvisioningProfileViewerTool"),
  "ipa-metadata-viewer": () => import("@/components/tools/IpaMetadataViewerTool"),
  // ---- B9 batch 40: r8 retrace, timing diagram, apk manifest, apk permission diff ----
  "android-r8-retrace": () => import("@/components/tools/AndroidR8RetraceTool"),
  "timing-diagram-editor": () => import("@/components/tools/TimingDiagramTool"),
  "apk-manifest-viewer": () => import("@/components/tools/ApkManifestViewerTool"),
  "apk-permission-comparison": () => import("@/components/tools/ApkPermissionComparisonTool"),
  // ---- B9 batch 39: compose, k8s, graphql, hid ----
  "docker-compose-validator": () => import("@/components/tools/DockerComposeValidatorTool"),
  "kubernetes-yaml-validator": () => import("@/components/tools/KubernetesYamlValidatorTool"),
  "graphql-schema-explorer": () => import("@/components/tools/GraphqlSchemaExplorerTool"),
  "hid-report-viewer": () => import("@/components/tools/HidReportViewerTool"),
  // ---- B9 batch 37: dockerfile, compose, kmap, modbus ----
  "dockerfile-checker": () => import("@/components/tools/DockerfileCheckerTool"),
  "docker-run-to-compose-converter": () => import("@/components/tools/DockerRunToComposeTool"),
  "karnaugh-map-solver": () => import("@/components/tools/KarnaughMapSolverTool"),
  "modbus-rtu-decoder": () => import("@/components/tools/ModbusRtuDecoderTool"),
  // ---- B9 batch 36: chmod, env, gs1, intel hex, binary diff ----
  "chmod-calculator": () => import("@/components/tools/ChmodCalculatorTool"),
  "env-converter": () => import("@/components/tools/EnvConverterTool"),
  "gs1-check-digit-calculator": () => import("@/components/tools/Gs1CheckDigitCalculatorTool"),
  "gs1-barcode-parser": () => import("@/components/tools/Gs1BarcodeParserTool"),
  "intel-hex-to-bin": () => import("@/components/tools/IntelHexToBinaryTool"),
  "binary-file-comparison": () => import("@/components/tools/BinaryFileComparisonTool"),
  // ---- B8 batch 35: ass preview, merger, speed changer, audio player ----
  "ass-subtitle-preview": () => import("@/components/tools/AssSubtitlePreviewTool"),
  "video-merger": () => import("@/components/tools/VideoMergerTool"),
  "video-speed-changer": () => import("@/components/tools/VideoSpeedChangerTool"),
  "audio-file-player": () => import("@/components/tools/AudioFilePlayerTool"),
  // ---- B8 batch 34: av sync, mp4/mkv subtitles, burn subs, watermark ----
  "audio-video-sync-test": () => import("@/components/tools/AudioVideoSyncTestTool"),
  "mp4-subtitle-extractor": () => import("@/components/tools/Mp4SubtitleExtractorTool"),
  "mkv-track-extractor": () => import("@/components/tools/MkvTrackExtractorTool"),
  "burn-subtitles-into-video": () => import("@/components/tools/BurnSubtitlesTool"),
  "video-watermark": () => import("@/components/tools/VideoWatermarkTool"),
  // ---- B8 batch 33: pixelation, scopes, cue player, storyboard, dcp check ----
  "video-pixelation": () => import("@/components/tools/VideoPixelationTool"),
  "video-waveform-vectorscope": () => import("@/components/tools/VideoWaveformVectorscopeTool"),
  "bin-cue-player": () => import("@/components/tools/BinCuePlayerTool"),
  "storyboard-editor": () => import("@/components/tools/StoryboardEditorTool"),
  "dcp-package-checker": () => import("@/components/tools/DcpPackageCheckerTool"),
  // ---- B8 batch 32: mp4 metadata, spectrogram, WSOLA speed, pitch, shot list ----
  "video-metadata-cleaner": () => import("@/components/tools/VideoMetadataCleanerTool"),
  "audio-spectrogram": () => import("@/components/tools/AudioSpectrogramTool"),
  "audio-speed-changer": () => import("@/components/tools/AudioSpeedChangerTool"),
  "audio-pitch-changer": () => import("@/components/tools/AudioPitchChangerTool"),
  "shot-list-editor": () => import("@/components/tools/ShotListEditorTool"),
  // ---- B8 batch 31: codec matrix, teleprompter, additive synth, AIFF, contact sheet, denoise ----
  "browser-media-codec-test": () => import("@/components/tools/MediaCodecTestTool"),
  "online-teleprompter": () => import("@/components/tools/TeleprompterTool"),
  "fourier-waveform-synthesizer": () => import("@/components/tools/FourierWaveformSynthesizerTool"),
  "lossless-audio-converter": () => import("@/components/tools/LosslessAudioConverterTool"),
  "video-contact-sheet": () => import("@/components/tools/VideoContactSheetTool"),
  "audio-noise-reduction": () => import("@/components/tools/AudioNoiseReductionTool"),
  // ---- B8 batch 30: EDL, RT60, bilingual subs, cue split, chapters, BPM ----
  "edit-list-to-csv": () => import("@/components/tools/EdlToCsvTool"),
  "reverberation-time-calculator": () => import("@/components/tools/ReverberationTimeCalculatorTool"),
  "bilingual-subtitle-merger": () => import("@/components/tools/BilingualSubtitleMergerTool"),
  "cue-audio-splitter": () => import("@/components/tools/CueAudioSplitterTool"),
  "podcast-chapter-generator": () => import("@/components/tools/PodcastChapterGeneratorTool"),
  "bpm-detector": () => import("@/components/tools/BpmDetectorTool"),
  // ---- B8 batch 29: subtitle QC, timecode, spectrum, mic, recorder ----
  "subtitle-checker": () => import("@/components/tools/SubtitleCheckerTool"),
  "subtitle-drift-fixer": () => import("@/components/tools/SubtitleDriftFixerTool"),
  "timecode-calculator": () => import("@/components/tools/TimecodeCalculatorTool"),
  "audio-spectrum-analyzer": () => import("@/components/tools/AudioSpectrumAnalyzerTool"),
  "microphone-test": () => import("@/components/tools/MicrophoneTestTool"),
  "audio-recorder": () => import("@/components/tools/AudioRecorderTool"),

  // ---- B8 batch 28: signal generators, channel surgery, id3 ----
  "white-noise-generator": () => import("@/components/tools/WhiteNoiseGeneratorTool"),
  "audio-test-signal-generator": () => import("@/components/tools/AudioTestSignalGeneratorTool"),
  "stereo-to-mono": () => import("@/components/tools/StereoToMonoTool"),
  "audio-reverser": () => import("@/components/tools/AudioReverserTool"),
  "stereo-channel-splitter": () => import("@/components/tools/StereoChannelSplitterTool"),
  "mp3-tag-editor": () => import("@/components/tools/Mp3TagEditorTool"),
  // ---- B6 batch 27: bookmark editor ----
  "pdf-bookmark-editor": () => import("@/components/tools/PdfBookmarkEditorTool"),
  // ---- gap fill 26: pdf-merge, svg-to-png (dangling related refs) ----
  "pdf-merge": () => import("@/components/tools/PdfMergeTool"),
  "svg-to-png-converter": () => import("@/components/tools/SvgToPngConverterTool"),
  // ---- B6 batch 25: form fields to xlsx, grayscale, text stamps ----
  // ---- 2026-12-24: the three gaps the intent audit kept flagging ----
  "compress-pdf": () => import("@/components/tools/CompressPdfTool"),
  "video-to-gif": () => import("@/components/tools/VideoToGifTool"),
  "excel-to-json": () => import("@/components/tools/ExcelToJsonTool"),
  "pdf-form-to-excel": () => import("@/components/tools/PdfFormToExcelTool"),
  "pdf-to-grayscale": () => import("@/components/tools/PdfToGrayscaleTool"),
  "annotate-pdf": () => import("@/components/tools/AnnotatePdfTool"),
  // ---- B6 batch 24: attachments, notebook, fillable forms ----
  "extract-pdf-attachments": () => import("@/components/tools/ExtractPdfAttachmentsTool"),
  "ipynb-to-pdf-converter": () => import("@/components/tools/IpynbToPdfConverterTool"),
  "create-fillable-pdf": () => import("@/components/tools/CreateFillablePdfTool"),
  // ---- B6 batch 23: text extraction, viewer, page images, text diff ----
  "pdf-text-extractor": () => import("@/components/tools/PdfTextExtractorTool"),
  "pdf-viewer": () => import("@/components/tools/PdfViewerTool"),
  "pdf-image-extractor": () => import("@/components/tools/PdfImageExtractorTool"),
  "compare-pdf": () => import("@/components/tools/ComparePdfTool"),
  // ---- B6 batch 22: crop, resize, bleed audit, owner password, booklet ----
  "pdf-crop": () => import("@/components/tools/PdfCropTool"),
  "resize-pdf-pages": () => import("@/components/tools/ResizePdfPagesTool"),
  "pdf-bleed-checker": () => import("@/components/tools/PdfBleedCheckerTool"),
  "remove-pdf-owner-password": () => import("@/components/tools/RemovePdfOwnerPasswordTool"),
  "pdf-booklet-pages-per-sheet": () => import("@/components/tools/PdfBookletPagesPerSheetTool"),
  // ---- B6 batch 21: paper, dielines, PDF inspection/tiling/metadata ----
  "graph-paper-generator": () => import("@/components/tools/GraphPaperGeneratorTool"),
  "lined-paper-generator": () => import("@/components/tools/LinedPaperGeneratorTool"),
  "printer-test-page-generator": () => import("@/components/tools/PrinterTestPageGeneratorTool"),
  "tuck-end-box-dieline-generator": () => import("@/components/tools/TuckEndBoxDielineGeneratorTool"),
  "pdf-info-viewer": () => import("@/components/tools/PdfInfoViewerTool"),
  "pdf-tiler": () => import("@/components/tools/PdfTilerTool"),
  "pdf-metadata-remover": () => import("@/components/tools/PdfMetadataRemoverTool"),
  // ---- B5 batch 20: CBOR/MessagePack, binary plist ----
  "cbor-messagepack-converter": () => import("@/components/tools/CborMessagepackConverterTool"),
  "binary-plist-json-converter": () => import("@/components/tools/BinaryPlistJsonConverterTool"),
  // ---- B5 batch 19: Shopify CSV, mailing labels, classroom, CSV<->OFX ----
  "shopify-product-csv-validator": () => import("@/components/tools/ShopifyProductCsvValidatorTool"),
  "mailing-label-printer": () => import("@/components/tools/MailingLabelPrinterTool"),
  "classroom-seating-chart-maker": () => import("@/components/tools/ClassroomSeatingChartMakerTool"),
  "csv-to-ofx-converter": () => import("@/components/tools/CsvToOfxConverterTool"),
  "ofx-to-csv-converter": () => import("@/components/tools/OfxToCsvConverterTool"),
  // ---- B11 batch 18: seating chart, dead pixel, GPU info, gradient test ----
  "wedding-seating-chart-maker": () => import("@/components/tools/WeddingSeatingChartTool"),
  "dead-pixel-test": () => import("@/components/tools/DeadPixelTestTool"),
  "gpu-information": () => import("@/components/tools/GpuInformationTool"),
  "monitor-gradient-test": () => import("@/components/tools/MonitorGradientTestTool"),
  // ---- B11 batch 17: BPMN viewer/editor/PDF, dependency tree, syntax tree ----
  "bpmn-viewer": () => import("@/components/tools/BpmnViewerTool"),
  "bpmn-editor": () => import("@/components/tools/BpmnEditorTool"),
  "bpmn-to-pdf-converter": () => import("@/components/tools/BpmnToPdfConverterTool"),
  "dependency-tree-editor": () => import("@/components/tools/DependencyTreeEditorTool"),
  "syntax-tree-generator": () => import("@/components/tools/SyntaxTreeGeneratorTool"),
  // ---- B11 batch 16: Venn, DOT preview, ER diagram ----
  "venn-diagram-maker": () => import("@/components/tools/VennDiagramMakerTool"),
  "graphviz-dot-previewer": () => import("@/components/tools/GraphvizDotPreviewerTool"),
  "er-diagram-editor": () => import("@/components/tools/ErDiagramEditorTool"),
  // ---- B5 batch 15: ID, postal, coordinate and date generators; CSV sample and HTML table ----
  "isbn-generator": () => import("@/components/tools/IsbnGeneratorTool"),
  "upc-generator": () => import("@/components/tools/UpcGeneratorTool"),
  "vin-generator": () => import("@/components/tools/VinGeneratorTool"),
  "postal-code-generator": () => import("@/components/tools/PostalCodeGeneratorTool"),
  "random-coordinate-generator": () => import("@/components/tools/CoordinateGeneratorTool"),
  "random-date-generator": () => import("@/components/tools/RandomDateGeneratorTool"),
  "csv-random-sampler": () => import("@/components/tools/CsvRandomSamplerTool"),
  "csv-to-html-table-converter": () => import("@/components/tools/CsvToHtmlTableTool"),
  // ---- B5 batch 14: XPath, JMESPath, schema diff, XML<->JSON, XSD, HTML tables ----
  "jmespath-tester": () => import("@/components/tools/JmespathTesterTool"),
  "json-schema-diff": () => import("@/components/tools/JsonSchemaDiffTool"),
  "xpath-tester": () => import("@/components/tools/XpathTesterTool"),
  "xml-to-json-converter": () => import("@/components/tools/XmlToJsonConverterTool"),
  "xml-schema-validator": () => import("@/components/tools/XmlSchemaValidatorTool"),
  "html-to-csv-converter": () => import("@/components/tools/HtmlToCsvConverterTool"),
  // ---- B11: device and display testers ----
  "device-information": () => import("@/components/tools/DeviceInformationTool"),
  "screen-size-ppi-calculator": () => import("@/components/tools/ScreenPpiCalculatorTool"),
  "refresh-rate-test": () => import("@/components/tools/RefreshRateTestTool"),
  "mouse-tester": () => import("@/components/tools/MouseTesterTool"),
  "multitouch-test": () => import("@/components/tools/MultitouchTestTool"),
  "online-ruler": () => import("@/components/tools/OnlineRulerTool"),
  "gamepad-tester": () => import("@/components/tools/GamepadTesterTool"),
  // ---- B5 batch 12: JSON query, patch, redaction and schema ----
  "jsonpath-tester": () => import("@/components/tools/JsonpathTesterTool"),
  "json-patch-applier": () => import("@/components/tools/JsonPatchApplierTool"),
  "json-redactor": () => import("@/components/tools/JsonRedactorTool"),
  "json-schema-generator": () => import("@/components/tools/JsonSchemaGeneratorTool"),
  "json-schema-example-generator": () => import("@/components/tools/JsonSchemaExampleGeneratorTool"),
  "jsonl-viewer": () => import("@/components/tools/JsonlViewerTool"),
  // ---- B5 batch 11: data format converters ----
  "json-to-toml-converter": () => import("@/components/tools/JsonToTomlConverterTool"),
  "toml-to-json-converter": () => import("@/components/tools/TomlToJsonConverterTool"),
  "toml-to-yaml-converter": () => import("@/components/tools/TomlToYamlConverterTool"),
  "yaml-to-toml-converter": () => import("@/components/tools/YamlToTomlConverterTool"),
  "json-jsonl-converter": () => import("@/components/tools/JsonJsonlConverterTool"),
  "jsonl-to-csv-converter": () => import("@/components/tools/JsonlToCsvConverterTool"),
  // ---- B7 network (batch 10): OpenPGP key generation ----
  "pgp-key-generator": () => import("@/components/tools/PgpKeyGeneratorTool"),
  // ---- B7 network (batch 9): OpenPGP signature verification ----
  "openpgp-signature-verifier": () => import("@/components/tools/OpenPgpSignatureVerifierTool"),
  // ---- B7 network (batch 8): SSH key generation ----
  "ssh-key-generator": () => import("@/components/tools/SshKeyGeneratorTool"),
  // ---- B7 network (batch 7): netlog and CSR ----
  "chrome-netlog-viewer": () => import("@/components/tools/ChromeNetlogViewerTool"),
  "csr-generator": () => import("@/components/tools/CsrGeneratorTool"),
  // ---- B7 network (batch 6): MAC family ----
  "mac-address-lookup": () => import("@/components/tools/MacAddressLookupTool"),
  "mac-address-vendor-lookup": () => import("@/components/tools/MacAddressVendorLookupTool"),
  "mac-address-block-lookup": () => import("@/components/tools/MacAddressBlockLookupTool"),
  "mac-address-to-ipv6-link-local-address-converter": () => import("@/components/tools/MacToIpv6LinkLocalTool"),
  // ---- B7 network (batch 5): X.509 and SSH keys ----
  "certificate-public-key-parser": () => import("@/components/tools/CertificatePublicKeyParserTool"),
  "x509-certificate-chain-analyzer": () => import("@/components/tools/X509CertificateChainAnalyzerTool"),
  "ssh-public-key-fingerprint": () => import("@/components/tools/SshPublicKeyFingerprintTool"),
  // ---- B7 network (batch 4): HAR trio and pcap ----
  "har-analyzer": () => import("@/components/tools/HarAnalyzerTool"),
  "har-compare": () => import("@/components/tools/HarCompareTool"),
  "har-sanitizer": () => import("@/components/tools/HarSanitizerTool"),
  "pcap-viewer": () => import("@/components/tools/PcapViewerTool"),
  // ---- B7 network (batch 3): mail headers, DMARC reports, zone file, torrent ----
  "email-header-analyzer": () => import("@/components/tools/EmailHeaderAnalyzerTool"),
  "dmarc-report-viewer": () => import("@/components/tools/DmarcReportViewerTool"),
  "dns-zone-file-parser": () => import("@/components/tools/DnsZoneFileParserTool"),
  "torrent-file-viewer": () => import("@/components/tools/TorrentFileViewerTool"),
  // ---- B7 network (batch 2): cache headers, SPF/DMARC, magnet ----
  "http-cache-header-analyzer": () => import("@/components/tools/HttpCacheHeaderAnalyzerTool"),
  "spf-record-validator": () => import("@/components/tools/SpfRecordValidatorTool"),
  "dmarc-record-generator": () => import("@/components/tools/DmarcRecordGeneratorTool"),
  "magnet-link-viewer": () => import("@/components/tools/MagnetLinkViewerTool"),
  "chinese-to-pinyin": () => import("@/components/tools/ChineseToPinyinTool"),
  "fancy-text-generator": () => import("@/components/tools/FancyTextGeneratorTool"),
  "kana-romaji-converter": () => import("@/components/tools/KanaRomajiConverterTool"),
  "nato-phonetic-alphabet-translator": () => import("@/components/tools/NatoPhoneticAlphabetTranslatorTool"),
  "korean-romanization": () => import("@/components/tools/KoreanRomanizationTool"),
  "ipa-keyboard": () => import("@/components/tools/IpaKeyboardTool"),
  "bibliography-converter": () => import("@/components/tools/BibliographyConverterTool"),
  "kana-flashcard-generator": () => import("@/components/tools/KanaFlashcardGeneratorTool"),
  "word-cloud-generator": () => import("@/components/tools/WordCloudGeneratorTool"),
  // ==================== InBrowser B4 T20: local tools / closure (2026-12) ====================
  "local-font-book": () => import("@/components/tools/LocalFontBookTool"),
  "opml-editor": () => import("@/components/tools/OpmlEditorTool"),
  "saml-response-viewer": () => import("@/components/tools/SamlResponseViewerTool"),
  "sitemap-compare": () => import("@/components/tools/SitemapCompareTool"),
  "google-shopping-feed-validator": () => import("@/components/tools/GoogleShoppingFeedValidatorTool"),
  "flashcard-maker": () => import("@/components/tools/FlashcardMakerTool"),
  "online-notepad": () => import("@/components/tools/OnlineNotepadTool"),
  "online-to-do-list": () => import("@/components/tools/OnlineTodoListTool"),
};

// ---------------------------------------------------------------------------
// ToolLoader — dynamically loads ONLY the requested component
// ---------------------------------------------------------------------------
export function ToolLoader({ toolId }: { toolId: string }): ReactNode {
  const [Component, setComponent] = useState<React.ComponentType<any> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const loader = componentLoaders[toolId];
    if (!loader) return; // No component for this tool — fallback to ToolDetailSections

    setLoading(true);
    setError(false);
    loader()
      .then(m => {
        setComponent(() => m.default);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [toolId]);

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading...</div>;
  }

  if (error || !Component) {
    // Component not found or failed to load — render nothing
    // ToolDetailSections in page.tsx will show the descriptions/FAQ
    return null;
  }

  return <Component />;
}
