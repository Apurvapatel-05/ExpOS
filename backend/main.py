from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import Column, Integer, String, Float, Text, ForeignKey
import hashlib
import os
import secrets
from jose import jwt
from datetime import datetime, timedelta
from typing import Optional
import random

if __package__:
    from .database import Base, engine, get_db, SessionLocal
else:
    from database import Base, engine, get_db, SessionLocal

SECRET = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)

def hash_password(password):
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100000).hex()
    return f"{salt}${digest}"

def verify_password(password, encoded):
    try:
        salt, digest = encoded.split("$", 1)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100000).hex()
        return secrets.compare_digest(candidate, digest)
    except (ValueError, AttributeError):
        return False

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(String)
    company = Column(String)

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True)
    name = Column(String)
    category = Column(String)
    hs_code = Column(String)
    supplier = Column(String)
    country = Column(String)
    price = Column(Float)
    currency = Column(String, default="USD")
    moq = Column(Integer)
    capacity = Column(String)
    lead_time = Column(String)
    verification = Column(String)
    description = Column(Text)

class Buyer(Base):
    __tablename__ = "buyers"
    id = Column(Integer, primary_key=True)
    company = Column(String)
    country = Column(String)
    required_product = Column(String)
    score = Column(Integer)
    verification = Column(String)

class Supplier(Base):
    __tablename__ = "suppliers"
    id = Column(Integer, primary_key=True)
    company = Column(String)
    country = Column(String)
    category = Column(String)
    capacity = Column(String)
    experience = Column(Integer)
    score = Column(Integer)
    verification = Column(String)

class Trade(Base):
    __tablename__ = "trade"
    id = Column(Integer, primary_key=True)
    product = Column(String)
    category = Column(String)
    hs_code = Column(String)
    importing_country = Column(String)
    exporting_country = Column(String)
    year = Column(Integer)
    month = Column(Integer)
    import_value = Column(Float)
    export_value = Column(Float)
    unit_price = Column(Float)
    growth = Column(Float)

class RFQ(Base):
    __tablename__ = "rfqs"
    id = Column(Integer, primary_key=True)
    buyer_id = Column(Integer)
    product = Column(String)
    quantity = Column(Integer)
    unit = Column(String)
    target_price = Column(Float)
    destination = Column(String)
    status = Column(String, default="Open")
    timeline = Column(String)

class Quotation(Base):
    __tablename__ = "quotations"
    id = Column(Integer, primary_key=True)
    rfq_id = Column(Integer)
    supplier = Column(String)
    price = Column(Float)
    currency = Column(String)
    quantity = Column(Integer)
    delivery = Column(String)
    status = Column(String, default="Submitted")

class Verification(Base):
    __tablename__ = "verifications"
    id = Column(Integer, primary_key=True)
    company = Column(String)
    country = Column(String)
    registration = Column(String)
    status = Column(String, default="Pending Verification")

class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True)
    conversation = Column(String)
    sender = Column(String)
    text = Column(Text)
    created_at = Column(String)

Base.metadata.create_all(bind=engine)

app = FastAPI(title="ExpOS API", description="Local synthetic trade intelligence demo")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

COUNTRIES = ["India","USA","China","UAE","Germany","UK","Japan","Australia","Canada","Singapore","Vietnam","Saudi Arabia","Bangladesh","France","South Korea"]
CATEGORIES = ["Tissue & Paper","Textiles","Agriculture","Chemicals","Electronics","Machinery","Packaging","Construction"]
PRODUCT_CATEGORIES = {
    "Premium Facial Tissue": "Tissue & Paper",
    "Virgin Kraft Paper": "Tissue & Paper",
    "Organic Cotton Fabric": "Textiles",
    "Basmati Rice": "Agriculture",
    "Industrial Adhesive": "Chemicals",
    "Solar Components": "Electronics",
    "CNC Milling Machine": "Machinery",
    "Corrugated Cartons": "Packaging",
    "Ceramic Tiles": "Construction",
    "Polymer Granules": "Chemicals",
    "LED Modules": "Electronics",
    "Wheat Flour": "Agriculture",
    "Medical Textiles": "Textiles",
    "Food Packaging Film": "Packaging",
    "Steel Sheets": "Construction",
    "Laboratory Glassware": "Laboratory Supplies",
    "Spare Parts": "Machinery",
    "Insulation Panels": "Construction",
    "Coir Fiber": "Textiles",
    "Recycled Paper": "Tissue & Paper",
}
PRODUCTS = list(PRODUCT_CATEGORIES)


def demo_description(category):
    return f"Export-ready synthetic {category.lower()} product for marketplace demonstration."


def repair_demo_categories(db):
    # Older demo databases assigned categories by row index, independent of product.
    for name, category in PRODUCT_CATEGORIES.items():
        for listing in db.query(Product).filter(Product.name == name, Product.category != category):
            if listing.description == demo_description(listing.category):
                listing.description = demo_description(category)
                listing.category = category
        db.query(Trade).filter(Trade.product == name, Trade.category != category).update(
            {Trade.category: category}, synchronize_session=False
        )


def seed():
    db = SessionLocal()
    if db.query(User).count():
        with db:
            repair_demo_categories(db)
            db.commit()
        return
    users = [
        User(name="Demo Buyer", email="buyer@expos.demo", password_hash=hash_password("buyer123"), role="Buyer", company="Apex Retail GmbH"),
        User(name="Demo Supplier", email="supplier@expos.demo", password_hash=hash_password("supplier123"), role="Supplier", company="Evergreen Exports"),
        User(name="Demo Administrator", email="admin@expos.demo", password_hash=hash_password("admin123"), role="Administrator", company="ExpOS Operations"),
    ]
    db.add_all(users)
    random.seed(42)
    for i in range(30):
        name = PRODUCTS[i % len(PRODUCTS)]
        cat = PRODUCT_CATEGORIES[name]
        country = COUNTRIES[i % len(COUNTRIES)]
        db.add(Product(name=name, category=cat, hs_code=f"{4800+i:04d}", supplier=f"{country} Trade House {i+1}", country=country, price=round(random.uniform(1.2,920),2), currency="USD", moq=100+i*10, capacity=f"{500+i*25} units/month", lead_time=f"{10+i%20} days", verification="Verified" if i%3 else "Pending", description=demo_description(cat)))
    for i in range(30):
        db.add(Buyer(company=f"Buyer {i+1} {COUNTRIES[i%15]} Pvt Ltd", country=COUNTRIES[i%15], required_product=PRODUCTS[i%20], score=70+i%30, verification="Verified" if i%4 else "Pending Verification"))
        db.add(Supplier(company=f"{COUNTRIES[i%15]} Supply Co. {i+1}", country=COUNTRIES[i%15], category=CATEGORIES[i%8], capacity=f"{1000+i*50} units/month", experience=3+i%12, score=72+i%28, verification="Verified" if i%3 else "Under Review"))
    for i in range(24*30):
        month = i % 12 + 1
        imp = COUNTRIES[(i//12)%15]
        exp = COUNTRIES[(i*5+3)%15]
        if imp == exp: exp = COUNTRIES[(i*5+4)%15]
        price = round(random.uniform(1.5,180),2)
        name = PRODUCTS[i % len(PRODUCTS)]
        db.add(Trade(product=name, category=PRODUCT_CATEGORIES[name], hs_code=f"{4800+i%20:04d}", importing_country=imp, exporting_country=exp, year=2024+(i//12)%2, month=month, import_value=round(random.uniform(300000,8500000),2), export_value=round(random.uniform(280000,8200000),2), unit_price=price, growth=round(random.uniform(-8,24),1)))
    for i in range(20):
        db.add(RFQ(buyer_id=1+(i%30), product=PRODUCTS[i%20], quantity=100*(i+1), unit="units", target_price=round(random.uniform(2,150),2), destination=COUNTRIES[i%15], status=["Open","In Review","Quoted","Closed"][i%4], timeline=f"{15+i%30} days"))
    for i in range(30):
        db.add(Quotation(rfq_id=1+i%20, supplier=f"Supplier {i%30+1}", price=round(random.uniform(2,160),2), currency="USD", quantity=100*(i%10+1), delivery=f"{10+i%25} days"))
    for i in range(12):
        db.add(Verification(company=f"{COUNTRIES[i%15]} Trading House {i+1}", country=COUNTRIES[i%15], registration=f"REG-{202400+i}", status=["Pending Verification","Under Review","Verified","Rejected"][i%4]))
    db.add_all([Message(conversation="Apex Retail GmbH · Evergreen Exports", sender="Apex Retail GmbH", text="Hello, can you share your production schedule?", created_at="2026-12-27 09:30"),
                Message(conversation="Apex Retail GmbH · Evergreen Exports", sender="Evergreen Exports", text="Yes. We can supply in 18 days and share a sample first.", created_at="2026-12-27 09:42")])
    db.commit(); db.close()

seed()

def auth(authorization: Optional[str] = Header(default=None), db: Session = Depends(get_db)):
    if not authorization or not authorization.startswith("Bearer "): raise HTTPException(401, "Authentication required")
    try:
        data = jwt.decode(authorization.split(" ",1)[1], SECRET, algorithms=["HS256"])
        user = db.query(User).filter(User.id == data["sub"]).first()
        if not user: raise HTTPException(401, "Invalid token")
        return user
    except Exception:
        raise HTTPException(401, "Invalid token")

@app.post("/api/auth/login")
def login(payload: dict, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.get("email")).first()
    if not user or not verify_password(payload.get("password",""), user.password_hash):
        raise HTTPException(401, "Invalid credentials")
    token = jwt.encode({"sub": str(user.id), "exp": datetime.utcnow()+timedelta(days=7)}, SECRET, algorithm="HS256")
    return {"token":token,"user":{"id":user.id,"name":user.name,"email":user.email,"role":user.role,"company":user.company}}

@app.post("/api/auth/register")
def register(payload: dict, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload["email"]).first(): raise HTTPException(400,"Email already registered")
    user = User(name=payload["name"],email=payload["email"],password_hash=hash_password(payload["password"]),role=payload["role"],company=payload["company"])
    db.add(user); db.commit(); db.refresh(user)
    return {"id":user.id,"name":user.name,"email":user.email,"role":user.role}

@app.get("/api/products")
def products(search: str="", category: str="", db: Session=Depends(get_db)):
    q=db.query(Product)
    if search: q=q.filter(Product.name.ilike(f"%{search}%") | Product.supplier.ilike(f"%{search}%"))
    if category: q=q.filter(Product.category==category)
    return [{"id":p.id,"name":p.name,"category":p.category,"hs_code":p.hs_code,"supplier":p.supplier,"country":p.country,"price":p.price,"currency":p.currency,"moq":p.moq,"capacity":p.capacity,"lead_time":p.lead_time,"verification":p.verification,"description":p.description} for p in q.all()]

@app.get("/api/buyers")
def buyers(db: Session=Depends(get_db)):
    return [{"id":b.id,"company":b.company,"country":b.country,"required_product":b.required_product,"score":b.score,"verification":b.verification} for b in db.query(Buyer).all()]

@app.get("/api/suppliers")
def suppliers(db: Session=Depends(get_db)):
    return [{"id":s.id,"company":s.company,"country":s.country,"category":s.category,"capacity":s.capacity,"experience":s.experience,"score":s.score,"verification":s.verification} for s in db.query(Supplier).all()]

@app.get("/api/trade")
def trade(product: str="", country: str="", db: Session=Depends(get_db)):
    q=db.query(Trade)
    if product: q=q.filter(Trade.product==product)
    if country: q=q.filter((Trade.importing_country==country)|(Trade.exporting_country==country))
    rows=q.limit(720).all()
    return [{"id":r.id,"product":r.product,"category":r.category,"hs_code":r.hs_code,"importing_country":r.importing_country,"exporting_country":r.exporting_country,"year":r.year,"month":r.month,"import_value":r.import_value,"export_value":r.export_value,"unit_price":r.unit_price,"growth":r.growth} for r in rows]

@app.get("/api/analytics")
def analytics(db: Session=Depends(get_db)):
    trades=db.query(Trade).all()
    countries=[{"country":c,"demand":sum(t.import_value for t in trades if t.importing_country==c),"supply":sum(t.export_value for t in trades if t.exporting_country==c),"growth":round(sum(t.growth for t in trades if t.importing_country==c)/max(1,sum(1 for t in trades if t.importing_country==c)),1)} for c in COUNTRIES]
    return {"countries":countries,"products":PRODUCTS[:20],"kpis":{"globalTrade":sum(t.import_value+t.export_value for t in trades),"activeRFQs":db.query(RFQ).count(),"products":db.query(Product).count(),"verified":db.query(Supplier).filter(Supplier.verification=="Verified").count()}}

@app.get("/api/rfqs")
def rfqs(db: Session=Depends(get_db)):
    return [{"id":r.id,"buyer_id":r.buyer_id,"product":r.product,"quantity":r.quantity,"unit":r.unit,"target_price":r.target_price,"destination":r.destination,"status":r.status,"timeline":r.timeline} for r in db.query(RFQ).all()]

@app.post("/api/rfqs")
def create_rfq(payload: dict, db: Session=Depends(get_db)):
    r=RFQ(buyer_id=payload.get("buyer_id",1), product=payload["product"],quantity=payload["quantity"],unit=payload["unit"],target_price=payload["target_price"],destination=payload["destination"],timeline=payload["timeline"])
    db.add(r); db.commit(); db.refresh(r)
    return {"id":r.id,"status":"Open"}

@app.get("/api/quotations")
def quotations(rfq_id: int=None, db: Session=Depends(get_db)):
    q=db.query(Quotation)
    if rfq_id: q=q.filter(Quotation.rfq_id==rfq_id)
    return [{"id":qv.id,"rfq_id":qv.rfq_id,"supplier":qv.supplier,"price":qv.price,"currency":qv.currency,"quantity":qv.quantity,"delivery":qv.delivery,"status":qv.status} for qv in q.all()]

@app.post("/api/quotations")
def create_quotation(payload: dict, db: Session=Depends(get_db)):
    q=Quotation(rfq_id=payload["rfq_id"],supplier=payload["supplier"],price=payload["price"],currency=payload.get("currency","USD"),quantity=payload["quantity"],delivery=payload["delivery"])
    db.add(q); db.commit(); db.refresh(q)
    return {"id":q.id,"status":"Submitted"}

@app.get("/api/messages")
def messages(db: Session=Depends(get_db)):
    return [{"id":m.id,"conversation":m.conversation,"sender":m.sender,"text":m.text,"created_at":m.created_at} for m in db.query(Message).all()]

@app.post("/api/messages")
def send_message(payload: dict, db: Session=Depends(get_db)):
    m=Message(conversation=payload["conversation"],sender=payload["sender"],text=payload["text"],created_at=datetime.now().strftime("%Y-%m-%d %H:%M"))
    db.add(m); db.commit(); db.refresh(m)
    return {"id":m.id,"created_at":m.created_at}

@app.get("/api/verifications")
def verifications(db: Session=Depends(get_db)):
    return [{"id":v.id,"company":v.company,"country":v.country,"registration":v.registration,"status":v.status} for v in db.query(Verification).all()]

@app.post("/api/verifications")
def submit_verification(payload: dict, db: Session=Depends(get_db)):
    v=Verification(company=payload["company"],country=payload["country"],registration=payload["registration"],status="Pending Verification")
    db.add(v); db.commit(); db.refresh(v)
    return {"id":v.id,"status":v.status}

@app.patch("/api/verifications/{verification_id}")
def update_verification(verification_id:int,payload:dict,db:Session=Depends(get_db)):
    v=db.query(Verification).filter(Verification.id==verification_id).first()
    if not v: raise HTTPException(404,"Verification request not found")
    v.status=payload["status"]; db.commit(); return {"id":v.id,"status":v.status}

@app.post("/api/ai")
def ai(payload: dict, db: Session=Depends(get_db)):
    message=payload.get("message","").lower()
    if "tissue" in message or "paper" in message:
        answer="Germany and the USA show the strongest tissue-paper demand in this synthetic dataset. For an Indian manufacturer, Germany offers a strong opportunity, followed by the UAE for faster regional logistics."
    elif "uae" in message or "growing" in message:
        answer="The UAE shows high-growth potential for packaging, tissue, and construction materials. Prioritize products with a high opportunity score and regional shipping advantages."
    elif "quote" in message or "quotation" in message:
        answer="Compare the lowest landed cost, delivery reliability, Incoterms, quotation validity, and supplier credibility. A lower unit price is not always better if freight or minimum quantities reduce the total value."
    elif "supplier" in message or "buyer" in message:
        answer="Use the verified supplier and buyer directories. Match HS code, destination country, credibility score, MOQ, production capacity, and response performance before outreach."
    else:
        answer="ExpOS AI (Simulated) can help assess HS categories, compare countries, identify opportunity scores, draft negotiation messages, and explain basic Incoterms. This response uses the local demo dataset, not external AI."
    return {"answer":answer,"mode":"Simulated Local AI","disclaimer":"Synthetic data — not a binding trade recommendation."}

@app.get("/api/admin/stats")
def admin_stats(db: Session=Depends(get_db)):
    return {"users":db.query(User).count(),"buyers":db.query(User).filter(User.role=="Buyer").count(),"suppliers":db.query(User).filter(User.role=="Supplier").count(),"verified":db.query(Supplier).filter(Supplier.verification=="Verified").count(),"pending":db.query(Verification).filter(Verification.status.in_(["Pending Verification","Under Review"])).count(),"products":db.query(Product).count(),"rfqs":db.query(RFQ).count(),"activity":42}
