declare module "imagetracerjs" {
  export interface ImageTracerRgba {
    r: number;
    g: number;
    b: number;
    a: number;
  }

  export interface ImageTracerOptions {
    corsenabled?: boolean;
    ltres?: number;
    qtres?: number;
    pathomit?: number;
    rightangleenhance?: boolean;
    colorsampling?: number;
    numberofcolors?: number;
    mincolorratio?: number;
    colorquantcycles?: number;
    layering?: number;
    strokewidth?: number;
    linefilter?: boolean;
    scale?: number;
    roundcoords?: number;
    viewbox?: boolean;
    desc?: boolean;
    blurradius?: number;
    blurdelta?: number;
    pal?: ImageTracerRgba[];
  }

  const ImageTracer: {
    imagedataToSVG(
      imagedata: { width: number; height: number; data: Uint8ClampedArray | number[] },
      options?: ImageTracerOptions | string,
    ): string;
  };

  export default ImageTracer;
}
