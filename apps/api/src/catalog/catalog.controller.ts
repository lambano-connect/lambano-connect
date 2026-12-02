import { MarketplaceSourceSchema, ParseCatalogUrlRequestSchema } from "@lambano/shared";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Public } from "../auth/decorators.js";
import { CatalogService } from "./catalog.service.js";
import {
  CatalogProductNotFoundError,
  InvalidCatalogUrlError,
  UnsupportedCatalogMarketplaceError,
} from "./catalog.types.js";

@Controller("catalog")
export class CatalogController {
  constructor(
    @Inject(CatalogService)
    private readonly catalogService: CatalogService,
  ) {}

  @Public()
  @Get("categories/:marketplace/:category")
  async listCategory(
    @Param("marketplace") rawMarketplace: string,
    @Param("category") category: string,
    @Query("cursor") cursor?: string,
  ) {
    const parsedMarketplace = MarketplaceSourceSchema.safeParse(rawMarketplace.toUpperCase());
    if (!parsedMarketplace.success) {
      throw new BadRequestException("Marketplace invalide.");
    }
    if (!category.trim()) {
      throw new BadRequestException("Catégorie requise.");
    }
    return this.catalogService.listCategory(parsedMarketplace.data, category, cursor ?? null);
  }

  @Public()
  @Get("products/:marketplace/:externalId")
  async getProduct(
    @Param("marketplace") rawMarketplace: string,
    @Param("externalId") externalId: string,
    @Query("fresh") fresh?: string,
  ) {
    const parsedMarketplace = MarketplaceSourceSchema.safeParse(rawMarketplace.toUpperCase());
    if (!parsedMarketplace.success) {
      throw new BadRequestException("Marketplace invalide.");
    }
    const product = await this.catalogService.getProduct(parsedMarketplace.data, externalId, {
      bypassCache: fresh === "true" || fresh === "1",
    });
    if (!product) {
      throw new NotFoundException("Produit introuvable dans le catalogue.");
    }
    return product;
  }

  @Public()
  @Post("parse-url")
  @HttpCode(200)
  async parseUrl(@Body() body: unknown) {
    const parsedBody = ParseCatalogUrlRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      const issue = parsedBody.error.issues[0]?.message ?? "URL produit invalide.";
      throw new BadRequestException(issue);
    }

    try {
      return await this.catalogService.parseUrl(parsedBody.data.url);
    } catch (error) {
      if (error instanceof InvalidCatalogUrlError) {
        throw new BadRequestException(error.message);
      }
      if (error instanceof UnsupportedCatalogMarketplaceError) {
        throw new UnprocessableEntityException(error.message);
      }
      if (error instanceof CatalogProductNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
