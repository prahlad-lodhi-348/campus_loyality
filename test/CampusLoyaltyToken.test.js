const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CampusLoyaltyToken (CLT)", function () {
  const INITIAL_SUPPLY = ethers.parseUnits("1000", 18);

  async function deployTokenFixture() {
    const [deployer, alice, bob, charlie] = await ethers.getSigners();
    const TokenFactory = await ethers.getContractFactory("CampusLoyaltyToken");
    const token = await TokenFactory.deploy();
    await token.waitForDeployment();
    return { token, deployer, alice, bob, charlie };
  }

  it("sets metadata and mints fixed 1,000 CLT supply to deployer only", async function () {
    const { token, deployer, alice, bob } = await deployTokenFixture();

    expect(await token.name()).to.equal("Campus Loyalty Token");
    expect(await token.symbol()).to.equal("CLT");
    expect(await token.decimals()).to.equal(18n);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
    expect(await token.balanceOf(deployer.address)).to.equal(INITIAL_SUPPLY);
    expect(await token.balanceOf(alice.address)).to.equal(0n);
    expect(await token.balanceOf(bob.address)).to.equal(0n);
  });

  it("executes direct transfer A -> B and updates balances", async function () {
    const { token, deployer, alice } = await deployTokenFixture();
    const amount = ethers.parseUnits("25", 18);

    await expect(token.connect(deployer).transfer(alice.address, amount))
      .to.emit(token, "Transfer")
      .withArgs(deployer.address, alice.address, amount);

    expect(await token.balanceOf(deployer.address)).to.equal(INITIAL_SUPPLY - amount);
    expect(await token.balanceOf(alice.address)).to.equal(amount);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
  });

  it("supports approve A -> B, partial transferFrom by B, and tracks remaining allowance", async function () {
    const { token, deployer, alice, bob } = await deployTokenFixture();
    const approvedAmount = ethers.parseUnits("50", 18);
    const spentAmount = ethers.parseUnits("18", 18);
    const expectedRemaining = approvedAmount - spentAmount;

    await expect(token.connect(deployer).approve(alice.address, approvedAmount))
      .to.emit(token, "Approval")
      .withArgs(deployer.address, alice.address, approvedAmount);

    expect(await token.allowance(deployer.address, alice.address)).to.equal(approvedAmount);

    await expect(
      token.connect(alice).transferFrom(deployer.address, bob.address, spentAmount)
    )
      .to.emit(token, "Transfer")
      .withArgs(deployer.address, bob.address, spentAmount);

    expect(await token.balanceOf(bob.address)).to.equal(spentAmount);
    expect(await token.balanceOf(deployer.address)).to.equal(INITIAL_SUPPLY - spentAmount);
    expect(await token.allowance(deployer.address, alice.address)).to.equal(expectedRemaining);
  });

  it("revokes allowance back to 0 while keeping totalSupply unchanged", async function () {
    const { token, deployer, alice, bob } = await deployTokenFixture();
    const approvedAmount = ethers.parseUnits("40", 18);

    await token.connect(deployer).approve(alice.address, approvedAmount);
    expect(await token.allowance(deployer.address, alice.address)).to.equal(approvedAmount);

    await expect(token.connect(deployer).approve(alice.address, 0n))
      .to.emit(token, "Approval")
      .withArgs(deployer.address, alice.address, 0n);

    expect(await token.allowance(deployer.address, alice.address)).to.equal(0n);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);

    await expect(
      token.connect(alice).transferFrom(deployer.address, bob.address, ethers.parseUnits("1", 18))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(alice.address, 0n, ethers.parseUnits("1", 18));
  });

  it("reverts on insufficient balance and over-allowance transferFrom", async function () {
    const { token, deployer, alice, bob, charlie } = await deployTokenFixture();
    const oneToken = ethers.parseUnits("1", 18);

    await expect(token.connect(alice).transfer(bob.address, oneToken))
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
      .withArgs(alice.address, 0n, oneToken);

    const smallAllowance = ethers.parseUnits("10", 18);
    const overAmount = ethers.parseUnits("11", 18);
    await token.connect(deployer).approve(alice.address, smallAllowance);

    await expect(
      token.connect(alice).transferFrom(deployer.address, charlie.address, overAmount)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(alice.address, smallAllowance, overAmount);
  });
});
