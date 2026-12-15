import { TreeDecorator } from "../../plugin/types";

/** Adds the box type marker without coupling to other decorators. */
export class BoxTypeLabelDecorator implements TreeDecorator {
  readonly name = "box-type-label";

  decorate(args: Parameters<TreeDecorator["decorate"]>[0]): string {
    return args.shape?.getDataKind() === "box" ? "(box)" : "";
  }
}
