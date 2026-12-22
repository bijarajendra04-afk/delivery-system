from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    tms_base_url: str = ""
    tms_api_key: str = ""
    tms_auth_header: str = "Authorization"
    tms_auth_prefix: str = "Bearer "
    tms_ndr_path: str = "/v1/ndr-events"
    tms_shipment_path: str = "/v1/shipments/{awb}"
    tms_page_param: str = "cursor"
    db_path: str = "ndr.db"
    poll_seconds: int = 0  # 0 = manual sync only


settings = Settings()
